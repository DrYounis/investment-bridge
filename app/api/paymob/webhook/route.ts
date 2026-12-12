// POST /api/paymob/webhook
// Receives Paymob server-to-server notifications. HMAC-verified.
// Updates profiles.subscription_tier, creates subscription records.

import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { CONTRIBUTION_FLOOR, getTier } from '@/lib/contributionTiers';
import { Resend } from 'resend';
import { extrasOf, fetchPaymobTransaction, fulfillUnitPurchase, isPaid, verifyPaymobHmac, type PaymobTransaction } from '@/lib/payments/paymob';

const MEETING_PRODUCT_ID = 'f0848f83-ad00-4528-9936-b2a19f5e3ba2';

function mapTierLevel(tierLevel: string): 'free' | 'pro' | 'enterprise' {
  if (tierLevel === 'enterprise') return 'enterprise';
  if (tierLevel === 'pro') return 'pro';
  return 'free';
}

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try { payload = await request.json() as Record<string, unknown>; } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const transaction = payload?.obj as PaymobTransaction | undefined;
  if (!transaction) {
    return NextResponse.json({ error: 'Missing transaction object' }, { status: 400 });
  }

  // Authenticity: with PAYMOB_HMAC the signed body is trusted; otherwise Paymob's own copy is fetched
  // (needs PAYMOB_API_KEY). Paymob sends the signature as ?hmac= on the callback URL.
  const receivedHmac = new URL(request.url).searchParams.get('hmac') ?? payload.hmac ?? transaction.hmac;
  let trusted: PaymobTransaction | null;
  if (process.env.PAYMOB_HMAC) {
    if (!verifyPaymobHmac(transaction, receivedHmac)) {
      console.warn('[Paymob Webhook] HMAC FAILED — rejecting');
      return NextResponse.json({ error: 'Invalid HMAC' }, { status: 401 });
    }
    trusted = transaction;
  } else {
    trusted = await fetchPaymobTransaction(transaction.id);
    if (!trusted) {
      console.error('[Paymob Webhook] Cannot verify: set PAYMOB_HMAC (or PAYMOB_API_KEY) in Vercel');
      return NextResponse.json({ error: 'Unverified transaction' }, { status: 401 });
    }
  }

  if (!isPaid(trusted)) {
    return NextResponse.json({ received: true, fulfilled: false });
  }

  // Extras are unsigned, so they only route the request; amounts and owners come from server-side rows.
  const extras = { ...extrasOf(transaction), ...extrasOf(trusted) };
  const user_id = extras.user_id as string | undefined;
  const product_id = extras.product_id as string | undefined;

  // Unit purchases: matched to the server-side payment intent (amount + owner).
  if (extras.kind === 'units' || extras.reference) {
    const result = await fulfillUnitPurchase(trusted);
    // 500 on a transient failure so Paymob retries the notification.
    return NextResponse.json({ received: true, units: result }, { status: result === 'error' ? 500 : 200 });
  }

  if (!user_id) {
    console.error('[Paymob Webhook] Cannot identify user');
    return NextResponse.json({ error: 'Cannot identify user' }, { status: 422 });
  }

  try {
    const supabaseAdmin = createServiceClient();

    // Idempotent: the success page may have fulfilled this transaction already.
    const { data: seen } = await supabaseAdmin
      .from('transactions').select('id').eq('provider_transaction_id', String(trusted.id)).limit(1);
    if (seen?.length) return NextResponse.json({ received: true, already: true });

    // The paid amount must match the product's price (meeting product: at least the floor).
    if (product_id) {
      const { data: priced } = await supabaseAdmin.from('products').select('price').eq('id', product_id).maybeSingle();
      const paid = Number(trusted.amount_cents);
      const ok = product_id === MEETING_PRODUCT_ID
        ? paid >= CONTRIBUTION_FLOOR * 100
        : !!priced && paid === Math.round(Number(priced.price) * 100);
      if (!ok) {
        console.error('[Paymob Webhook] Amount does not match product price', { product_id, paid });
        return NextResponse.json({ received: true, fulfilled: false });
      }
    }

    let subscriptionTier: 'free' | 'pro' | 'enterprise' = 'pro';
    let intervalMonths = 1;

    if (product_id) {
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('tier_level, interval')
        .eq('id', product_id)
        .single();

      if (product) {
        subscriptionTier = mapTierLevel(product.tier_level);
        intervalMonths = product.interval === 'year' ? 12 : 1;
      }
    }

    const now = new Date();
    const endDate = new Date(now);
    endDate.setMonth(endDate.getMonth() + intervalMonths);

    await supabaseAdmin.from('transactions').insert({
      user_id,
      amount: Number(trusted.amount_cents) / 100,
      currency: trusted.currency || 'SAR',
      status: 'completed',
      provider: 'paymob',
      provider_transaction_id: String(trusted.id),
      product_id: product_id || null,
    });

    await supabaseAdmin.from('subscriptions')
      .update({ status: 'expired' })
      .eq('user_id', user_id)
      .eq('status', 'active');

    await supabaseAdmin.from('subscriptions').insert({
      user_id,
      product_id: product_id || null,
      status: 'active',
      start_date: now.toISOString(),
      end_date: endDate.toISOString(),
    });

    await supabaseAdmin.from('profiles')
      .update({ subscription_tier: subscriptionTier, updated_at: now.toISOString() })
      .eq('id', user_id);

    const paidAmount = Number(trusted.amount_cents) / 100;

    // Meeting product: write contribution tier + amount
    let tier: ReturnType<typeof getTier> = null;
    if (product_id === MEETING_PRODUCT_ID) {
      tier = getTier(paidAmount);
      await supabaseAdmin.from('profiles')
        .update({
          contribution_tier: tier?.key ?? null,
          contribution_amount: paidAmount,
          updated_at: now.toISOString(),
        })
        .eq('id', user_id);
      await supabaseAdmin.from('subscriptions')
        .update({ amount: paidAmount })
        .eq('user_id', user_id)
        .eq('status', 'active');
    }

    // Notify admin for ANY product
    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('email, full_name')
      .eq('id', user_id)
      .single();
    const userEmail = userProfile?.email || 'unknown';
    const userName = userProfile?.full_name || 'مستخدم';

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: 'مرفأ <noreply@marfa.sa>',
        to: ['ceo@marfa.sa', 'op.younis@gmail.com'],
        subject: `💰 اشتراك جديد — ${paidAmount} ريال | ${userName}`,
        html: `<div dir="rtl" style="font-family:'Tajawal',sans-serif;text-align:right">
          <h2 style="color:#c9a84c">اشتراك جديد في مرفأ</h2>
          <table>
            <tr><td><b>الاسم:</b></td><td>${userName}</td></tr>
            <tr><td><b>البريد:</b></td><td>${userEmail}</td></tr>
            <tr><td><b>المبلغ:</b></td><td style="color:#c9a84c;font-size:1.5rem;font-weight:bold">${paidAmount} ريال</td></tr>
            ${tier ? `<tr><td><b>الفئة:</b></td><td>${tier.ar} (${tier.en})</td></tr>` : ''}
            <tr><td><b>رقم العملية:</b></td><td>${trusted.id}</td></tr>
          </table>
        </div>`,
      }).catch(() => {}); // fire-and-forget
    }

    // Notify the customer about their new tier
    const tierLabel = subscriptionTier === 'enterprise' ? 'إنتربرايز' : subscriptionTier === 'pro' ? 'برو' : 'مجاني';
    if (process.env.RESEND_API_KEY && userEmail && userEmail !== 'unknown') {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: 'مرفأ <noreply@marfa.sa>',
        to: userEmail,
        subject: '🎉 تم تفعيل اشتراكك في مرفأ',
        html: `<div dir="rtl" style="font-family:'Tajawal',sans-serif;background:#faf8f2;padding:24px;max-width:560px;margin:0 auto;border:1px solid #c9a84c33;border-radius:16px;text-align:right">
          <h2 style="color:#c9a84c;margin:0 0 16px">🎉 تم تفعيل اشتراكك</h2>
          <p style="color:#0a0f1e;font-size:15px;line-height:1.8">مرحباً ${userName}،</p>
          <p style="color:#4a5b78;font-size:14px;line-height:1.8">يسعدنا إعلامك بأنه تم تفعيل اشتراكك بنجاح في منصة مرفأ.</p>
          <p style="color:#4a5b78;font-size:14px;line-height:1.8">الفئة الجديدة: <b style="color:#c9a84c">${tierLabel}</b></p>
          <p style="color:#4a5b78;font-size:14px;line-height:1.8">نشكرك على ثقتك، ونتطلع إلى رؤيتك في لقاءاتنا القادمة.</p>
          <hr style="border:none;border-top:1px solid #c9a84c33;margin:20px 0">
          <p style="color:#8a94a8;font-size:12px;margin:0">فريق مرفأ — حيث تَرسو الطموحات</p>
        </div>`,
      }).catch(() => {}); // fire-and-forget
    }

    console.log(`[Paymob Webhook] ✅ Fulfilled: user ${user_id} → ${subscriptionTier}`);
    return NextResponse.json({ received: true, fulfilled: true });
  } catch (error: unknown) {
    console.error('[Paymob Webhook] Error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
