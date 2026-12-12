import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isSuperAdminEmail } from '@/lib/auth/adminEmails';
import { commentOnNote, sendLetterNow } from '@/app/actions/passport';
import { CURRENT_COHORT, PATH_LABEL, type CohortPath } from '@/app/components/marfa/cohortConfig';
import { unitName } from '@/app/components/marfa/programData';

export const dynamic = 'force-dynamic';

type Member = { profile_id: string; path: string; unit_id: number | null; field: string | null; goal: string | null; joined_at: string };
type Note = { id: string; profile_id: string; unit_id: number; body: string; submitted_at: string; updated_at: string; presenter_comment: string | null };

/** Cohort roster and decision notes. Super admins only (checked here on the server, not just in the shell). */
const LETTER_FLASH: Record<string, string> = {
    sent: 'أُرسلت رسالة الإنجاز إلى بريد العضو.',
    'opted-out': 'لم تُرسل: العضو أوقف رسائل التشجيع.',
    'send-failed': 'تعذّر الإرسال (لا بريد للعضو أو خطأ في الخدمة).',
    'no-profile': 'لم يُعثر على العضو.',
};

export default async function AdminPassportPage({ searchParams }: { searchParams: Promise<{ letter?: string }> }) {
    const { letter } = await searchParams;
    const letterFlash = letter ? LETTER_FLASH[letter] ?? null : null;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !isSuperAdminEmail(user.email)) notFound();

    const service = createServiceClient();
    const [members, notes] = await Promise.all([
        service.from('cohort_members').select('profile_id, path, unit_id, field, goal, joined_at').eq('cohort', CURRENT_COHORT.key).order('joined_at'),
        service.from('unit_decision_notes').select('id, profile_id, unit_id, body, submitted_at, updated_at, presenter_comment').order('updated_at', { ascending: false }),
    ]);

    if (members.error || notes.error) {
        return (
            <div className="p-6 text-[#e3d9b8]" dir="rtl">
                <h1 className="text-2xl font-bold text-[#c9a84c] mb-3">الدفعة وأوراق القرار</h1>
                <p>جداول الدفعات غير موجودة بعد. شغّل ملف الترحيل <span dir="ltr">supabase/migrations/20261212_cohorts_passport.sql</span> في Supabase SQL Editor.</p>
            </div>
        );
    }

    const ids = [...new Set([...(members.data ?? []), ...(notes.data ?? [])].map((r) => r.profile_id))];
    const { data: profiles } = ids.length
        ? await service.from('profiles').select('id, full_name, student_number').in('id', ids)
        : { data: [] as { id: string; full_name: string | null; student_number: number | null }[] };
    const who = (id: string) => {
        const p = profiles?.find((x) => x.id === id);
        return p ? `${p.full_name || 'بدون اسم'}${p.student_number ? ` (#${p.student_number})` : ''}` : id.slice(0, 8);
    };

    return (
        <div className="p-6 space-y-8 text-[#faf8f2]" dir="rtl">
            <div>
                <h1 className="text-2xl font-bold text-[#c9a84c]">الدفعة وأوراق القرار</h1>
                <p className="text-sm text-[#e3d9b8]">{CURRENT_COHORT.nameAr} · {(members.data ?? []).length} عضواً · {(notes.data ?? []).length} ورقة قرار</p>
            </div>

            <section className="space-y-3">
                <h2 className="font-bold text-[#c9a84c]">أعضاء الدفعة</h2>
                {letterFlash && <p className="rounded-xl border border-[#c9a84c]/40 p-3 text-sm text-[#e3d9b8]">{letterFlash}</p>}
                <div className="overflow-x-auto rounded-2xl border border-[#c9a84c]/30">
                    <table className="w-full text-sm">
                        <thead className="bg-[#c9a84c]/10 text-[#e3d9b8]">
                            <tr><th className="p-3 text-right">العضو</th><th className="p-3 text-right">المسار</th><th className="p-3 text-right">المجال</th><th className="p-3 text-right">الهدف</th><th className="p-3 text-right">رسالة إنجاز</th></tr>
                        </thead>
                        <tbody className="divide-y divide-[#c9a84c]/10">
                            {(members.data as Member[] ?? []).map((m) => (
                                <tr key={m.profile_id}>
                                    <td className="p-3 font-bold">{who(m.profile_id)}</td>
                                    <td className="p-3">{PATH_LABEL[m.path as CohortPath]}{m.unit_id ? `: ${unitName(m.unit_id)}` : ''}</td>
                                    <td className="p-3 text-[#e3d9b8]">{m.field || '—'}</td>
                                    <td className="p-3 text-[#e3d9b8]">{m.goal || '—'}</td>
                                    <td className="p-3">
                                        <form action={sendLetterNow}>
                                            <input type="hidden" name="profile_id" value={m.profile_id} />
                                            <button className="rounded-full px-3 py-1 text-xs font-bold border border-[#c9a84c] text-[#c9a84c] hover:bg-[#c9a84c] hover:text-[#0a0f1e]">أرسل الآن</button>
                                        </form>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="space-y-4">
                <h2 className="font-bold text-[#c9a84c]">أوراق القرار</h2>
                {(notes.data as Note[] ?? []).map((n) => (
                    <article key={n.id} className="rounded-2xl border border-[#c9a84c]/30 p-4 space-y-3">
                        <p className="text-sm"><span className="font-bold">{who(n.profile_id)}</span> · الوحدة {n.unit_id}: {unitName(n.unit_id)}</p>
                        <p className="text-sm text-[#e3d9b8] whitespace-pre-line leading-relaxed">{n.body}</p>
                        <form action={commentOnNote} className="space-y-2">
                            <input type="hidden" name="note_id" value={n.id} />
                            <textarea name="comment" maxLength={2000} rows={2} defaultValue={n.presenter_comment ?? ''} placeholder="تعليقك (اختياري)"
                                className="w-full rounded-xl border border-[#c9a84c]/30 bg-[#0a0f1e] p-2 text-sm text-[#faf8f2]" />
                            <button type="submit" className="rounded-full px-4 py-1.5 text-xs font-bold bg-[#c9a84c] text-[#0a0f1e]">حفظ التعليق</button>
                        </form>
                    </article>
                ))}
            </section>
        </div>
    );
}
