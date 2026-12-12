// POST /api/paymob/fulfill
// Called from /payment-success as a backup in case the webhook is delayed.
// Grants access only for a transaction Paymob confirms as paid, owned by the signed-in user,
// for the right amount. Everything is read from Paymob's copy, not from the request body.

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { CONTRIBUTION_FLOOR } from '@/lib/contributionTiers';
import { extrasOf, fetchPaymobTransaction, fulfillUnitPurchase, isPaid, transactionFromRedirect, verifyPaymobHmac, type PaymobTransaction } from '@/lib/payments/paymob';

const MEETING_PRODUCT_ID = 'f0848f83-ad00-4528-9936-b2a19f5e3ba2';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const query = (body?.query && typeof body.query === 'object' ? body.query : {}) as Record<string, unknown>;

    // Authenticity: the redirect query is signed by Paymob (PAYMOB_HMAC); otherwise look the
    // transaction up server-to-server (PAYMOB_API_KEY). Never trust unsigned values from the browser.
    let tx: PaymobTransaction | null = null;
    let fromRedirect = false;
    if (process.env.PAYMOB_HMAC && query.hmac) {
      const signed = transactionFromRedirect(query);
      if (verifyPaymobHmac(signed, query.hmac)) { tx = signed; fromRedirect = true; }
    }
    if (!tx) tx = await fetchPaymobTransaction(body?.transactionId ?? query.id);
    if (!isPaid(tx)) {
      return NextResponse.json({ error: 'Payment not confirmed by provider' }, { status: 402 });
    }

    const extras = extrasOf(tx);
    if (fromRedirect || extras.kind === 'units' || extras.reference) {
      // The signed redirect carries no extras: a unit purchase is recognised by its order id.
      const result = await fulfillUnitPurchase(tx, user.id, { quietIfNoIntent: fromRedirect });
      if (result === 'fulfilled' || result === 'already') return NextResponse.json({ success: true, kind: 'units' });
      if (result === 'error') return NextResponse.json({ error: 'تعذّر فتح الوحدات، أعد تحميل الصفحة' }, { status: 500 });
      if (!(fromRedirect && result === 'not_units')) {
        return NextResponse.json({ error: 'Payment could not be matched' }, { status: 409 });
      }
      // A signed non-unit payment: it has no user/product, so the webhook completes it.
      return NextResponse.json({ success: true, pending: true }, { status: 202 });
    }

    if (extras.user_id !== user.id) {
      return NextResponse.json({ error: 'Payment belongs to another account' }, { status: 403 });
    }
    const productId = typeof extras.product_id === 'string' ? extras.product_id : null;
    const supabaseAdmin = createServiceClient();

    // Idempotent: the webhook may have fulfilled this transaction already.
    const { data: existing } = await supabaseAdmin
      .from('transactions').select('id').eq('provider_transaction_id', String(tx.id)).limit(1);
    if (existing?.length) return NextResponse.json({ success: true, already: true });

    let subscriptionTier: 'pro' | 'enterprise' = 'pro';
    let intervalMonths = 1;
    if (productId) {
      const { data: product } = await supabaseAdmin
        .from('products').select('tier_level, interval, price').eq('id', productId).maybeSingle();
      if (!product) return NextResponse.json({ error: 'Unknown product' }, { status: 400 });
      const paid = Number(tx.amount_cents);
      const amountOk = productId === MEETING_PRODUCT_ID
        ? paid >= CONTRIBUTION_FLOOR * 100
        : paid === Math.round(Number(product.price) * 100);
      if (!amountOk) return NextResponse.json({ error: 'Amount does not match product' }, { status: 409 });
      subscriptionTier = product.tier_level === 'enterprise' ? 'enterprise' : 'pro';
      intervalMonths = product.interval === 'year' ? 12 : 1;
    }

    const now = new Date();
    const endDate = new Date(now);
    endDate.setMonth(endDate.getMonth() + intervalMonths);

    await supabaseAdmin.from('transactions').insert({
      user_id: user.id,
      amount: Number(tx.amount_cents) / 100,
      currency: tx.currency || 'SAR',
      status: 'completed',
      provider: 'paymob',
      provider_transaction_id: String(tx.id),
      product_id: productId,
      metadata: { fulfilled_via: 'success_page' },
    });

    await supabaseAdmin.from('subscriptions')
      .update({ status: 'expired' })
      .eq('user_id', user.id)
      .eq('status', 'active');

    await supabaseAdmin.from('subscriptions').insert({
      user_id: user.id,
      product_id: productId,
      status: 'active',
      start_date: now.toISOString(),
      end_date: endDate.toISOString(),
    });

    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({ subscription_tier: subscriptionTier, updated_at: now.toISOString() })
      .eq('id', user.id);
    if (profileError) {
      return NextResponse.json({ error: 'Failed to upgrade account' }, { status: 500 });
    }

    return NextResponse.json({ success: true, tier: subscriptionTier });
  } catch (error: unknown) {
    console.error('[Fulfill] Error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal error' }, { status: 500 });
  }
}
