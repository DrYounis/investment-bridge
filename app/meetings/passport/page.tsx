import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import MarfaPassport, { type PassportMembership, type PassportNote } from '@/app/components/marfa/MarfaPassport';
import { CURRENT_COHORT, type CohortPath } from '@/app/components/marfa/cohortConfig';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'جواز مرفأ | مرفأ' };

type Search = { unit?: string; joined?: string; paid?: string; saved?: string; error?: string };

export default async function PassportPage({ searchParams }: { searchParams: Promise<Search> }) {
    const sp = await searchParams;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login?redirect=/meetings/passport');

    // majlis_attendance is service-role only (no RLS policies), so read it on the server,
    // filtered strictly to the signed-in member's own rows. The cohort tables use RLS (own rows).
    const service = createServiceClient();
    const [{ data: profile }, { data: rows }, member, listens, notes] = await Promise.all([
        service.from('profiles').select('full_name, student_number').eq('id', user.id).maybeSingle(),
        service.from('majlis_attendance').select('meeting_number').eq('profile_id', user.id),
        supabase.from('cohort_members').select('path, unit_id').eq('profile_id', user.id).eq('cohort', CURRENT_COHORT.key).maybeSingle(),
        supabase.from('episode_listens').select('episode_code').eq('profile_id', user.id),
        supabase.from('unit_decision_notes').select('unit_id, body, presenter_comment').eq('profile_id', user.id),
    ]);

    // Until the migration has run these tables do not exist; show the passport without the interactive parts.
    const cohortReady = !member.error && !listens.error && !notes.error;

    const name = profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'عضو مرفأ';
    const attended = (rows ?? []).map((r) => Number(r.meeting_number));
    const membership: PassportMembership | null = member.data
        ? { path: member.data.path as CohortPath, unitId: member.data.unit_id ?? null }
        : null;
    const noteMap: Record<number, PassportNote> = {};
    for (const n of notes.data ?? []) noteMap[n.unit_id] = { body: n.body, comment: n.presenter_comment };

    const flash = sp.paid ? 'paid' : sp.joined ? 'joined' : sp.saved ? 'saved' : sp.error === 'length' || sp.error === 'save' ? sp.error : null;

    return (
        <div className="min-h-screen bg-[#faf8f2]" dir="rtl">
            <main className="max-w-5xl mx-auto pt-28 pb-16 px-4">
                <MarfaPassport
                    name={name}
                    memberNumber={profile?.student_number ?? null}
                    attended={attended}
                    listened={cohortReady ? (listens.data ?? []).map((l) => l.episode_code) : []}
                    notes={cohortReady ? noteMap : {}}
                    membership={cohortReady ? membership : null}
                    cohortReady={cohortReady}
                    openUnit={sp.unit ? Number(sp.unit) : null}
                    flash={flash}
                />
            </main>
        </div>
    );
}
