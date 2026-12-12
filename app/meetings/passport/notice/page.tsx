import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import PrintButton from '@/app/components/marfa/PrintButton';
import { CURRENT_COHORT, FOUNDING_COHORT_AR, PATH_LABEL, unitProgress, type CohortPath } from '@/app/components/marfa/cohortConfig';
import { PROGRAM, PROGRAM_UNITS } from '@/app/components/marfa/programData';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'إفادة إتمام | مرفأ' };

/** Printable completion notice («إفادة إتمام»). Free; shown only once the member's path is complete. */
export default async function NoticePage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login?redirect=/meetings/passport/notice');

    const service = createServiceClient();
    const [{ data: profile }, { data: rows }, member, listens, notes] = await Promise.all([
        service.from('profiles').select('full_name, student_number').eq('id', user.id).maybeSingle(),
        service.from('majlis_attendance').select('meeting_number').eq('profile_id', user.id),
        supabase.from('cohort_members').select('path, unit_id').eq('profile_id', user.id).eq('cohort', CURRENT_COHORT.key).maybeSingle(),
        supabase.from('episode_listens').select('episode_code').eq('profile_id', user.id),
        supabase.from('unit_decision_notes').select('unit_id').eq('profile_id', user.id),
    ]);
    if (member.error || !member.data) redirect('/meetings/passport');

    const attended = new Set((rows ?? []).map((r) => Number(r.meeting_number)));
    const heard = new Set((listens.data ?? []).map((l) => l.episode_code));
    const noted = new Set((notes.data ?? []).map((n) => n.unit_id));
    const done = PROGRAM_UNITS.filter((u) => unitProgress(u.id, attended, heard, noted).complete);
    const path = member.data.path as CohortPath;
    const eligible = path === 'full' ? done.length === PROGRAM_UNITS.length : path === 'unit' && done.some((u) => u.id === member.data!.unit_id);
    if (!eligible) redirect('/meetings/passport');

    const shown = path === 'unit' ? done.filter((u) => u.id === member.data!.unit_id) : done;
    const name = profile?.full_name || user.user_metadata?.full_name || 'عضو مرفأ';
    const today = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'long' }).format(new Date());

    return (
        <div className="min-h-screen bg-[#faf8f2] print:bg-white" dir="rtl">
            <main className="max-w-3xl mx-auto pt-28 pb-16 px-4 print:pt-0 space-y-6">
                <article className="bg-white rounded-3xl border-4 border-double border-[#c9a84c] p-10 text-center space-y-5">
                    <p className="text-sm font-bold text-[#8a6d1f]">{PROGRAM.nameAr}</p>
                    <h1 className="text-4xl font-black text-[#0a0f1e]">إفادة إتمام</h1>
                    <p className="text-[#64748b]">يُفاد بأن</p>
                    <p className="text-3xl font-black text-[#0a0f1e]">{name}</p>
                    <p className="text-sm text-[#64748b]">
                        {profile?.student_number ? <>رقم العضوية <span dir="ltr">#{profile.student_number}</span> · </> : null}
                        {attended.size > 0 ? `${FOUNDING_COHORT_AR} · ` : ''}{CURRENT_COHORT.nameAr} · {PATH_LABEL[path]}
                    </p>
                    <p className="text-[#0a0f1e]">
                        أتمّ {shown.length === 1 ? 'وحدة' : `${shown.length} وحدات`} في حلقات دراسة الحالات بمرفأ، حضوراً ونقاشاً وورقة قرار:
                    </p>
                    <ul className="flex flex-wrap justify-center gap-2">
                        {shown.map((u) => (
                            <li key={u.id} className="rounded-full border border-[#c9a84c] px-3 py-1 text-sm font-bold text-[#8a6d1f]">{u.nameAr}</li>
                        ))}
                    </ul>
                    <p className="text-sm text-[#64748b]">{today}</p>
                    <p className="text-xs text-[#64748b] border-t border-[#c9a84c]/30 pt-4">
                        مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة. هذه الإفادة لا تمثل درجة علمية ولا شهادة رسمية. marfa.sa
                    </p>
                </article>
                <div className="flex justify-center gap-4 print:hidden">
                    <PrintButton label="طباعة أو حفظ PDF" />
                    <Link href="/meetings/passport" className="rounded-full px-5 py-2 text-sm font-bold border border-[#c9a84c] text-[#8a6d1f]">العودة إلى الجواز</Link>
                </div>
            </main>
        </div>
    );
}
