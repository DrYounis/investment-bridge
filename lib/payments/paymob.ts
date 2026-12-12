import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { Resend } from 'resend';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PaymobTransaction = Record<string, any>;

function baseUrl(secretKey: string): string {
    return secretKey.startsWith('sau_') ? 'https://ksa.paymob.com' : 'https://accept.paymob.com';
}

/** Fetch a transaction from Paymob itself (the authoritative copy, never the browser's or the webhook body's). */
export async function fetchPaymobTransaction(transactionId: unknown): Promise<PaymobTransaction | null> {
    const secretKey = process.env.PAYMOB_SECRET_KEY;
    const id = String(transactionId ?? '');
    if (!secretKey || !/^\d+$/.test(id)) return null;
    try {
        const res = await fetch(`${baseUrl(secretKey)}/api/acceptance/transactions/${id}`, {
            headers: { Authorization: `Token ${secretKey}` },
            cache: 'no-store',
        });
        if (!res.ok) return null;
        return (await res.json()) as PaymobTransaction;
    } catch {
        return null;
    }
}

export function isPaid(tx: PaymobTransaction | null): tx is PaymobTransaction {
    return !!tx && tx.success === true && !tx.pending && !tx.is_refunded && !tx.is_voided;
}

/** Intention extras can appear in different places depending on the Paymob flow. */
export function extrasOf(tx: PaymobTransaction): Record<string, unknown> {
    return (tx.payment_key_claims?.extra ?? tx.extra ?? tx.order?.extra ?? {}) as Record<string, unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UnitFulfilment = 'fulfilled' | 'already' | 'not_units' | 'mismatch' | 'unpaid';

/**
 * Grant paid units for a verified Paymob transaction.
 * The transaction is matched to the payment_intents row the server created before checkout
 * (by our reference or Paymob's order id); amount and owner come from that row, not from the request.
 */
export async function fulfillUnitPurchase(tx: PaymobTransaction | null, expectProfileId?: string): Promise<UnitFulfilment> {
    if (!isPaid(tx)) return 'unpaid';
    const db = createServiceClient();
    const extras = extrasOf(tx);
    const ref = [extras.reference, tx.order?.merchant_order_id, tx.special_reference].map((v) => String(v ?? '')).find((v) => UUID.test(v));
    const orderId = tx.order?.id ?? tx.order;

    const query = db.from('payment_intents').select('reference, profile_id, units, amount_halalas, status');
    const { data: intent, error } = ref
        ? await query.eq('reference', ref).maybeSingle()
        : orderId
            ? await query.eq('paymob_order_id', String(orderId)).maybeSingle()
            : { data: null, error: null };
    if (error || !intent) return 'not_units';
    if (expectProfileId && intent.profile_id !== expectProfileId) return 'mismatch';
    if (intent.status === 'paid') return 'already';
    if (Number(tx.amount_cents) !== Number(intent.amount_halalas)) {
        console.error('[Units] amount mismatch', { reference: intent.reference, paid: tx.amount_cents, expected: intent.amount_halalas });
        return 'mismatch';
    }

    // Claim the intent exactly once (concurrent webhook + success page).
    const { data: claimed } = await db
        .from('payment_intents')
        .update({ status: 'paid', paid_at: new Date().toISOString(), provider_transaction_id: String(tx.id) })
        .eq('reference', intent.reference)
        .eq('status', 'pending')
        .select('reference');
    if (!claimed?.length) return 'already';

    const units = (intent.units as number[]).map(Number);
    await db.from('unit_enrollments').upsert(
        units.map((u) => ({ profile_id: intent.profile_id, unit_id: u, payment_reference: intent.reference, granted_by: 'payment' })),
        { onConflict: 'profile_id,unit_id', ignoreDuplicates: true },
    );
    await db.from('transactions').insert({
        user_id: intent.profile_id,
        amount: Number(tx.amount_cents) / 100,
        currency: tx.currency || 'SAR',
        status: 'completed',
        provider: 'paymob',
        provider_transaction_id: String(tx.id),
        product_id: null,
        metadata: { kind: 'units', units, reference: intent.reference },
    });

    if (process.env.RESEND_API_KEY) {
        const { data: p } = await db.from('profiles').select('full_name, email').eq('id', intent.profile_id).maybeSingle();
        await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: 'مرفأ <noreply@marfa.sa>',
            to: ['ceo@marfa.sa', 'op.younis@gmail.com'],
            subject: `💰 تسجيل وحدات — ${Number(tx.amount_cents) / 100} ريال`,
            text: `${p?.full_name || 'عضو'} (${p?.email || '—'}) سجّل في الوحدات: ${units.join('، ')}. المبلغ ${Number(tx.amount_cents) / 100} ريال شامل الضريبة. رقم العملية ${tx.id}.`,
        }).catch(() => {});
    }
    return 'fulfilled';
}
