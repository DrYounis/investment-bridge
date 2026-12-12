// POST /api/paymob/intention
// Creates a Paymob payment intention and returns client_secret for Unified Checkout

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { CONTRIBUTION_FLOOR } from '@/lib/contributionTiers';
import { createServiceClient } from '@/lib/supabase/service';
import { cleanUnits, quoteUnits } from '@/lib/payments/unitPricing';
import { randomUUID } from 'crypto';

const MEETING_PRODUCT_ID = 'f0848f83-ad00-4528-9936-b2a19f5e3ba2';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { productId, price, applePay } = body;
    const db = createServiceClient();

    // Prices are always decided here, never taken from the browser.
    let amountInHalalas: number;
    let itemName: string;
    let itemDescription: string;
    let reference: string | null = null;
    let unitRow: { units: number[]; base_sar: number; vat_sar: number } | null = null;

    if (body.kind === 'units') {
      const requested = cleanUnits(body.units);
      if (!requested.length) {
        return NextResponse.json({ error: 'اختر وحدة واحدة على الأقل' }, { status: 400 });
      }
      const { data: owned, error: ownedError } = await db.from('unit_enrollments').select('unit_id').eq('profile_id', user.id);
      if (ownedError) {
        return NextResponse.json({ error: 'التسجيل في الوحدات غير متاح بعد' }, { status: 503 });
      }
      const have = new Set((owned ?? []).map((r) => Number(r.unit_id)));
      const units = requested.filter((u) => !have.has(u));
      if (!units.length) {
        return NextResponse.json({ error: 'أنت مسجّل في هذه الوحدات مسبقاً' }, { status: 409 });
      }
      // An open checkout for the same unit from the last 30 minutes may still be paid: warn before a second charge.
      if (!body.confirmOverlap) {
        const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
        const { data: open } = await db.from('payment_intents').select('units')
          .eq('profile_id', user.id).eq('status', 'pending').gte('created_at', since);
        const overlap = units.filter((u) => (open ?? []).some((o) => (o.units as number[]).map(Number).includes(u)));
        if (overlap.length) {
          return NextResponse.json({ error: 'pending_overlap', units: overlap }, { status: 409 });
        }
      }
      const quote = quoteUnits(units);
      amountInHalalas = quote.totalHalalas;
      itemName = quote.capped ? 'Marfa — full path' : `Marfa — ${units.length} unit(s)`;
      itemDescription = `Units ${units.join(', ')} (incl. 15% VAT)`;
      reference = randomUUID();
      unitRow = { units, base_sar: quote.baseSar, vat_sar: quote.vatSar };
    } else {
      if (!productId) {
        return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
      }
      const { data: product } = await db.from('products').select('name, price').eq('id', productId).maybeSingle();
      if (!product) {
        return NextResponse.json({ error: 'Unknown product' }, { status: 400 });
      }
      let sar = Number(product.price);
      // Meeting product: member-chosen amount, with a server-side floor.
      if (productId === MEETING_PRODUCT_ID) {
        sar = Number(price);
        if (!Number.isFinite(sar) || sar < CONTRIBUTION_FLOOR) {
          return NextResponse.json({ error: `الحد الأدنى للاشتراك ${CONTRIBUTION_FLOOR} ريال` }, { status: 400 });
        }
      }
      if (!Number.isFinite(sar) || sar <= 0) {
        return NextResponse.json({ error: 'Invalid product price' }, { status: 400 });
      }
      amountInHalalas = Math.round(sar * 100);
      itemName = product.name || 'Subscription';
      itemDescription = `Subscription for product: ${productId}`;
    }

    const integrationId = applePay
      ? parseInt(process.env.PAYMOB_APPLE_PAY_INTEGRATION_ID || '0', 10)
      : parseInt(process.env.PAYMOB_INTEGRATION_ID || '0', 10);

    if (!integrationId) {
      return NextResponse.json({ error: 'Payment method not configured' }, { status: 500 });
    }

    const intentionPayload = {
      amount: amountInHalalas,
      currency: 'SAR',
      payment_methods: [integrationId],
      items: [{
        name: itemName,
        amount: amountInHalalas,
        description: itemDescription,
        quantity: 1,
      }],
      ...(reference ? { special_reference: reference } : {}),
      billing_data: {
        first_name: user.user_metadata?.full_name?.split(' ')[0] || 'Customer',
        last_name: user.user_metadata?.full_name?.split(' ').slice(1).join(' ') || 'User',
        phone_number: user.phone || '+966500000000',
        email: user.email || 'customer@example.com',
      },
      extras: reference
        ? { user_id: user.id, kind: 'units', reference }
        : { user_id: user.id, product_id: productId },
      redirection_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://www.marfa.sa'}/dashboard/payment-success`,
      notification_url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://www.marfa.sa'}/api/paymob/webhook`,
    };

    const paymobSecretKey = process.env.PAYMOB_SECRET_KEY;
    if (!paymobSecretKey) {
      return NextResponse.json({ error: 'Server misconfiguration: missing PAYMOB_SECRET_KEY' }, { status: 500 });
    }

    const paymobBaseUrl = paymobSecretKey.startsWith('sau_')
      ? 'https://ksa.paymob.com'
      : 'https://accept.paymob.com';

    const response = await fetch(`${paymobBaseUrl}/v1/intention/`, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${paymobSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(intentionPayload),
    });

    const paymobData = await response.json();

    if (!response.ok) {
      console.error('[Paymob] Intention API Error:', paymobData);
      return NextResponse.json({ error: 'Failed to create payment intention', details: paymobData }, { status: response.status });
    }

    if (reference && unitRow) {
      const { error: intentError } = await db.from('payment_intents').insert({
        reference,
        profile_id: user.id,
        kind: 'units',
        units: unitRow.units,
        base_sar: unitRow.base_sar,
        vat_sar: unitRow.vat_sar,
        amount_halalas: amountInHalalas,
        paymob_intention_id: paymobData.id ? String(paymobData.id) : null,
        paymob_order_id: paymobData.intention_order_id ? String(paymobData.intention_order_id) : null,
      });
      if (intentError) {
        console.error('[Paymob] Could not record payment intent:', intentError);
        return NextResponse.json({ error: 'تعذّر بدء الدفع، حاول مرة أخرى' }, { status: 500 });
      }
    }

    return NextResponse.json({
      client_secret: paymobData.client_secret,
      intention_id: paymobData.id,
    });
  } catch (error: unknown) {
    console.error('Payment Error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Internal Server Error' }, { status: 500 });
  }
}
