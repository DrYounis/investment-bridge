import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import MarfaPassport from '@/app/components/marfa/MarfaPassport';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'جواز مرفأ | مرفأ' };

export default async function PassportPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login?redirect=/meetings/passport');

    // majlis_attendance is service-role only (no RLS policies), so read it on the server,
    // filtered strictly to the signed-in member's own rows.
    const service = createServiceClient();
    const [{ data: profile }, { data: rows }] = await Promise.all([
        service.from('profiles').select('full_name, student_number').eq('id', user.id).maybeSingle(),
        service.from('majlis_attendance').select('meeting_number').eq('profile_id', user.id),
    ]);

    const name = profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'عضو مرفأ';
    const attended = (rows ?? []).map((r) => Number(r.meeting_number));

    return (
        <div className="min-h-screen bg-[#faf8f2]" dir="rtl">
            <main className="max-w-5xl mx-auto pt-28 pb-16 px-4">
                <MarfaPassport name={name} memberNumber={profile?.student_number ?? null} attended={attended} />
            </main>
        </div>
    );
}
