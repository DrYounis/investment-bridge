import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { joinCohort } from '@/app/actions/passport';
import { CURRENT_COHORT, PATH_LABEL, type CohortPath } from '@/app/components/marfa/cohortConfig';
import { PROGRAM, PROGRAM_UNITS } from '@/app/components/marfa/programData';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الانضمام إلى الدفعة | مرفأ' };

const ERRORS: Record<string, string> = {
    path: 'اختر مساراً.',
    unit: 'اختر الوحدة التي تريدها.',
    save: 'لم نتمكن من حفظ انضمامك. حاول مرة أخرى.',
};

const PATH_HINT: Record<CohortPath, string> = {
    full: 'الوحدات العشر، وفي نهايتها مقعد في المجلس الختامي.',
    unit: 'وحدة واحدة تختارها، وتنتهي بإفادة إتمام لتلك الوحدة.',
    guest: 'لقاء واحد مجاني لتجرّب أجواء المجلس قبل أن تقرر.',
};

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const { error } = await searchParams;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login?redirect=/meetings/join');

    const { data: current, error: tableError } = await supabase
        .from('cohort_members')
        .select('path, unit_id, field, goal')
        .eq('profile_id', user.id)
        .eq('cohort', CURRENT_COHORT.key)
        .maybeSingle();

    const input = 'w-full rounded-2xl border border-[#c9a84c]/30 bg-white p-3 text-[#0a0f1e] focus:border-[#c9a84c] focus:outline-none';

    return (
        <div className="min-h-screen bg-[#faf8f2]" dir="rtl">
            <main className="max-w-2xl mx-auto pt-28 pb-16 px-4 space-y-6">
                <div className="text-center space-y-2">
                    <p className="text-xs font-bold text-[#8a6d1f]">{PROGRAM.nameAr}</p>
                    <h1 className="text-3xl font-black text-[#0a0f1e]">الانضمام إلى {CURRENT_COHORT.nameAr}</h1>
                    <p className="text-sm text-[#64748b] leading-relaxed">
                        خطوة خفيفة: لا شروط قبول، ولا اختبارات، ولا درجات. مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة.
                    </p>
                </div>

                {tableError ? (
                    <p className="rounded-2xl border border-[#c9a84c]/30 bg-white p-5 text-center text-[#64748b]">
                        التسجيل في الدفعات يُفتح قريباً.
                    </p>
                ) : (
                    <form action={joinCohort} className="bg-white rounded-3xl p-6 border border-[#c9a84c]/20 shadow-[0_8px_30px_rgba(10,15,30,0.06)] space-y-6">
                        {error && ERRORS[error] && (
                            <p role="alert" className="rounded-2xl bg-[#faf8f2] border border-[#c9a84c] p-3 text-sm font-bold text-[#8a6d1f]">
                                {ERRORS[error]}
                            </p>
                        )}

                        <fieldset className="space-y-3">
                            <legend className="font-bold text-[#0a0f1e] mb-2">اختر مسارك</legend>
                            {(Object.keys(PATH_LABEL) as CohortPath[]).map((p) => (
                                <label key={p} className="flex items-start gap-3 rounded-2xl border border-[#c9a84c]/30 p-4 cursor-pointer has-[:checked]:border-[#c9a84c] has-[:checked]:bg-[#faf8f2]">
                                    <input type="radio" name="path" value={p} defaultChecked={(current?.path ?? 'full') === p} className="mt-1 accent-[#c9a84c]" />
                                    <span>
                                        <span className="block font-bold text-[#0a0f1e]">{PATH_LABEL[p]}</span>
                                        <span className="block text-sm text-[#64748b]">{PATH_HINT[p]}</span>
                                    </span>
                                </label>
                            ))}
                        </fieldset>

                        <label className="block space-y-2">
                            <span className="font-bold text-[#0a0f1e]">إن اخترت وحدة واحدة: أي وحدة؟</span>
                            <select name="unit_id" defaultValue={current?.unit_id ?? ''} className={input}>
                                <option value="">—</option>
                                {PROGRAM_UNITS.map((u) => (
                                    <option key={u.id} value={u.id}>الوحدة {u.id}: {u.nameAr}</option>
                                ))}
                            </select>
                        </label>

                        <label className="block space-y-2">
                            <span className="font-bold text-[#0a0f1e]">مجالك أو مشروعك</span>
                            <input name="field" maxLength={200} defaultValue={current?.field ?? ''} placeholder="مثلاً: مطعم في حائل، أو طالب إدارة أعمال" className={input} />
                        </label>

                        <label className="block space-y-2">
                            <span className="font-bold text-[#0a0f1e]">ماذا تريد أن تتعلم؟</span>
                            <textarea name="goal" maxLength={500} rows={3} defaultValue={current?.goal ?? ''} className={input} />
                        </label>

                        <button type="submit" className="w-full rounded-2xl bg-[#c9a84c] py-3 font-black text-[#0a0f1e] hover:bg-[#8a6d1f] hover:text-[#faf8f2] transition-colors">
                            {current ? 'تحديث انضمامي' : 'انضم إلى الدفعة'}
                        </button>
                    </form>
                )}

                <p className="text-center text-sm">
                    <Link href="/meetings/passport" className="font-bold text-[#8a6d1f] hover:text-[#c9a84c]">جوازي في مرفأ</Link>
                </p>
            </main>
        </div>
    );
}
