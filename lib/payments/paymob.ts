import 'server-only';
import crypto from 'crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { Resend } from 'resend';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type PaymobTransaction = Record<string, any>;

const ADMIN_EMAILS = ['ceo@marfa.sa', 'op.younis@gmail.com'];

function baseUrl(): string {
    const key = process.env.PAYMOB_SECRET_KEY ?? '';
    return key && !key.startsWith('sau_') ? 'https://accept.paymob.com' : 'https://ksa.paymob.com';
}

/* ── HMAC (Paymob signs both the webhook body and the redirect query with PAYMOB_HMAC) ── */

function hmacString(tx: PaymobTransaction): string {
    const order = tx.order && typeof tx.order === 'object' ? tx.order.id : tx.order;
    const src = tx.source_data ?? {};
    return [
        tx.amount_cents, tx.created_at, tx.currency, tx.error_occured, tx.has_parent_transaction, tx.id,
        tx.integration_id, tx.is_3d_secure, tx.is_auth, tx.is_capture, tx.is_refunded, tx.is_standalone_payment,
        tx.is_voided, order, tx.owner, tx.pending, src.pan, src.sub_type, src.type, tx.success,
    ].map((v) => (v !== undefined && v !== null ? String(v) : '')).join('');
}

export function verifyPaymobHmac(tx: PaymobTransaction, received: unknown): boolean {
    const secret = process.env.PAYMOB_HMAC;
    if (!secret || typeof received !== 'string' || !/^[0-9a-f]+$/i.test(received)) return false;
    const computed = crypto.createHmac('sha512', secret).update(hmacString(tx)).digest('hex');
    const a = Buffer.from(computed, 'hex');
    const b = Buffer.from(received, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Paymob's redirect query (flat strings, e.g. `source_data.pan`) → a transaction-shaped object. */
export function transactionFromRedirect(q: Record<string, unknown>): PaymobTransaction {
    const s = (k: string) => (q[k] === undefined || q[k] === null ? undefined : String(q[k]));
    return {
        amount_cents: s('amount_cents'), created_at: s('created_at'), currency: s('currency'),
        error_occured: s('error_occured'), has_parent_transaction: s('has_parent_transaction'), id: s('id'),
        integration_id: s('integration_id'), is_3d_secure: s('is_3d_secure'), is_auth: s('is_auth'),
        is_capture: s('is_capture'), is_refunded: s('is_refunded'), is_standalone_payment: s('is_standalone_payment'),
        is_voided: s('is_voided'), order: s('order'), owner: s('owner'), pending: s('pending'),
        source_data: { pan: s('source_data.pan'), sub_type: s('source_data.sub_type'), type: s('source_data.type') },
        success: s('success'),
    };
}

/* ── Server-to-server lookup (needs PAYMOB_API_KEY: Paymob rejects the secret key on this endpoint) ── */

let cachedToken: { value: string; at: number } | null = null;

async function authToken(): Promise<string | null> {
    const apiKey = process.env.PAYMOB_API_KEY;
    if (!apiKey) return null;
    if (cachedToken && Date.now() - cachedToken.at < 30 * 60 * 1000) return cachedToken.value;
    try {
        const res = await fetch(`${baseUrl()}/api/auth/tokens`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ api_key: apiKey }),
            cache: 'no-store',
        });
        if (!res.ok) {
            console.error('[Paymob] auth token request failed', res.status);
            return null;
        }
        const { token } = (await res.json()) as { token?: string };
        if (!token) return null;
        cachedToken = { value: token, at: Date.now() };
        return token;
    } catch {
        return null;
    }
}

/** Fetch a transaction from Paymob itself. Returns null when no lookup credentials are configured or it fails. */
export async function fetchPaymobTransaction(transactionId: unknown): Promise<PaymobTransaction | null> {
    const id = String(transactionId ?? '');
    if (!/^\d+$/.test(id)) return null;
    const token = await authToken();
    if (!token) return null;
    try {
        const res = await fetch(`${baseUrl()}/api/acceptance/transactions/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
        });
        if (!res.ok) {
            console.error('[Paymob] transaction lookup failed', res.status);
            return null;
        }
        return (await res.json()) as PaymobTransaction;
    } catch {
        return null;
    }
}

const truthy = (v: unknown) => v === true || v === 'true';

export function isPaid(tx: PaymobTransaction | null): tx is PaymobTransaction {
    return !!tx && truthy(tx.success) && !truthy(tx.pending) && !truthy(tx.is_refunded) && !truthy(tx.is_voided);
}

/** Intention extras can appear in different places depending on the Paymob flow. */
export function extrasOf(tx: PaymobTransaction): Record<string, unknown> {
    return (tx.payment_key_claims?.extra ?? tx.extra ?? tx.order?.extra ?? {}) as Record<string, unknown>;
}

export async function notifyAdmins(subject: string, text: string): Promise<void> {
    console.error(`[Payments] ${subject} — ${text}`);
    if (!process.env.RESEND_API_KEY) return;
    await new Resend(process.env.RESEND_API_KEY).emails
        .send({ from: 'مرفأ <noreply@marfa.sa>', to: ADMIN_EMAILS, subject, text })
        .catch(() => {});
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UnitFulfilment = 'fulfilled' | 'already' | 'not_units' | 'mismatch' | 'unpaid' | 'error';

/**
 * Grant paid units for a transaction whose authenticity the caller has established
 * (HMAC-verified body/redirect, or Paymob's own copy from fetchPaymobTransaction).
 * Matched to the payment_intents row the server created before checkout: by Paymob's order id
 * (covered by the HMAC), else by our reference. Amount and owner come from that row.
 */
export async function fulfillUnitPurchase(
    tx: PaymobTransaction | null,
    expectProfileId?: string,
    opts: { quietIfNoIntent?: boolean } = {},
): Promise<UnitFulfilment> {
    if (!isPaid(tx)) return 'unpaid';
    const db = createServiceClient();
    const extras = extrasOf(tx);
    const orderId = tx.order && typeof tx.order === 'object' ? tx.order.id : tx.order;
    const ref = [extras.reference, tx.order?.merchant_order_id, tx.special_reference].map((v) => String(v ?? '')).find((v) => UUID.test(v));
    const cols = 'reference, profile_id, units, amount_halalas, status';

    let intent: { reference: string; profile_id: string; units: number[]; amount_halalas: number; status: string } | null = null;
    if (orderId) {
        const { data } = await db.from('payment_intents').select(cols).eq('paymob_order_id', String(orderId)).maybeSingle();
        intent = data;
    }
    if (!intent && ref) {
        const { data } = await db.from('payment_intents').select(cols).eq('reference', ref).maybeSingle();
        intent = data;
    }
    const paidSar = Number(tx.amount_cents) / 100;
    if (!intent) {
        if (opts.quietIfNoIntent) return 'not_units';
        await notifyAdmins('⚠️ دفعة وحدات بلا طلب مطابق', `عملية ${tx.id} (طلب ${orderId ?? '—'}) بمبلغ ${paidSar} ريال لم تُطابق أي طلب دفع. راجعها في Paymob وامنح الوحدات أو استردّ المبلغ.`);
        return 'not_units';
    }
    if (expectProfileId && intent.profile_id !== expectProfileId) return 'mismatch';
    if (intent.status === 'paid') return 'already';
    if (Number(tx.amount_cents) !== Number(intent.amount_halalas)) {
        await notifyAdmins('⚠️ مبلغ دفعة الوحدات لا يطابق الطلب', `عملية ${tx.id}: دُفع ${paidSar} ريال والمتوقع ${intent.amount_halalas / 100} ريال (طلب ${intent.reference}). لم تُفتح الوحدات.`);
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
    const { data: had } = await db.from('unit_enrollments').select('unit_id').eq('profile_id', intent.profile_id);
    const owned = new Set((had ?? []).map((r) => Number(r.unit_id)));
    const fresh = units.filter((u) => !owned.has(u));
    const dup = units.filter((u) => owned.has(u));

    if (fresh.length) {
        const { error: enrolError } = await db.from('unit_enrollments').upsert(
            fresh.map((u) => ({ profile_id: intent!.profile_id, unit_id: u, payment_reference: intent!.reference, granted_by: 'payment' })),
            { onConflict: 'profile_id,unit_id', ignoreDuplicates: true },
        );
        if (enrolError) {
            // Release the claim so the next webhook retry or success-page call can grant the units.
            await db.from('payment_intents').update({ status: 'pending', paid_at: null, provider_transaction_id: null }).eq('reference', intent.reference);
            await notifyAdmins('⚠️ تعذّر فتح وحدات مدفوعة', `عملية ${tx.id} (طلب ${intent.reference}): فشل تسجيل الوحدات ${fresh.join('، ')}. ${enrolError.message}`);
            return 'error';
        }
    }

    const { error: txError } = await db.from('transactions').insert({
        user_id: intent.profile_id,
        amount: paidSar,
        currency: tx.currency || 'SAR',
        status: 'completed',
        provider: 'paymob',
        provider_transaction_id: String(tx.id),
        product_id: null,
        metadata: { kind: 'units', units, duplicate_units: dup, reference: intent.reference },
    });
    if (txError) console.error('[Units] transaction log insert failed', txError.message);

    const { data: p } = await db.from('profiles').select('full_name, email').eq('id', intent.profile_id).maybeSingle();
    const who = `${p?.full_name || 'عضو'} (${p?.email || '—'})`;
    if (dup.length) {
        await notifyAdmins('⚠️ دفعة مكررة لوحدة — يلزم استرداد', `${who} دفع لوحدات يملكها مسبقاً: ${dup.join('، ')} ضمن عملية ${tx.id} (${paidSar} ريال). استردّ قيمتها من Paymob.`);
    }
    await notifyAdmins(`💰 تسجيل وحدات — ${paidSar} ريال`, `${who} سجّل في الوحدات: ${units.join('، ')}. المبلغ ${paidSar} ريال شامل الضريبة. رقم العملية ${tx.id}.`);
    return 'fulfilled';
}
