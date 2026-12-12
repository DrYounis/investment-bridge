import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { isSuperAdminEmail } from '@/lib/auth/adminEmails';

export const MEETING_PRODUCT_ID = 'f0848f83-ad00-4528-9936-b2a19f5e3ba2';
export const LEGACY_CUTOFF = '2026-07-26'; // Users registered before this keep free full access

export interface MeetingAccess {
    /** Legacy member, active meeting subscriber, Pro/Enterprise or super admin: everything open. */
    full: boolean;
    /** Units paid for (empty when full or none). */
    units: number[];
}

/** Server-side access check for the meetings area. Mirrors MeetingScheduleGate's rules plus paid units. */
export async function getMeetingAccess(userId: string, email?: string | null): Promise<MeetingAccess> {
    if (isSuperAdminEmail(email)) return { full: true, units: [] };
    const db = createServiceClient();
    const [{ data: profile }, { data: subs }, enrol] = await Promise.all([
        db.from('profiles').select('created_at, subscription_tier').eq('id', userId).maybeSingle(),
        db.from('subscriptions').select('product_id').eq('user_id', userId).eq('status', 'active'),
        db.from('unit_enrollments').select('unit_id').eq('profile_id', userId),
    ]);
    const legacy = !!profile?.created_at && profile.created_at < LEGACY_CUTOFF;
    const pro = profile?.subscription_tier === 'pro' || profile?.subscription_tier === 'enterprise';
    const sub = (subs ?? []).some((s) => s.product_id === MEETING_PRODUCT_ID);
    if (legacy || pro || sub) return { full: true, units: [] };
    // Before the migration has run the table is missing; treat as no paid units.
    return { full: false, units: enrol.error ? [] : (enrol.data ?? []).map((r) => Number(r.unit_id)) };
}
