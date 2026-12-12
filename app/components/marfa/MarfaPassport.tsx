import React from 'react';
import Link from 'next/link';
import { PROGRAM, PROGRAM_EPISODES, PROGRAM_UNITS, unitName } from './programData';
import { SCHEDULE_DATA } from './scheduleData';
import { CURRENT_COHORT, FOUNDING_COHORT_AR, NOTE_MAX, NOTE_MIN, PATH_LABEL, unitProgress, type CohortPath } from './cohortConfig';
import { saveDecisionNote, toggleListen } from '@/app/actions/passport';

export interface PassportNote { body: string; comment: string | null }
export interface PassportMembership { path: CohortPath; unitId: number | null }

interface MarfaPassportProps {
    name: string;
    memberNumber: number | null;
    /** Live meeting numbers (1-based) the member attended. */
    attended: number[];
    /** Podcast episode codes the member marked as heard. */
    listened?: string[];
    /** Decision notes by unit id. */
    notes?: Record<number, PassportNote>;
    membership?: PassportMembership | null;
    /** False until the cohort tables exist; hides the interactive parts. */
    cohortReady?: boolean;
    /** Unit whose note form should open (after a save or an error). */
    openUnit?: number | null;
    flash?: 'joined' | 'paid' | 'saved' | 'length' | 'save' | null;
}

const FLASH: Record<string, string> = {
    joined: 'تم انضمامك إلى الدفعة. هذا جوازك.',
    paid: 'تم الدفع وفُتحت وحداتك. لقاءاتها وملفاتها متاحة في جدول اللقاءات.',
    saved: 'حُفظت ورقة القرار.',
    length: `ورقة القرار بين ${NOTE_MIN} و${NOTE_MAX} حرف.`,
    save: 'لم نتمكن من الحفظ. حاول مرة أخرى.',
};

/** «جواز مرفأ»: member card plus one page per unit. Live meetings are stamped from attendance;
 *  podcast episodes are stamped when the member marks them heard; each unit closes with a decision note. */
export default function MarfaPassport({
    name, memberNumber, attended, listened = [], notes = {}, membership = null,
    cohortReady = false, openUnit = null, flash = null,
}: MarfaPassportProps) {
    const seen = new Set(attended);
    const heard = new Set(listened);
    const noteUnits = new Set(Object.keys(notes).map(Number));
    const liveTotal = PROGRAM_EPISODES.filter((e) => e.type === 'live').length;
    const stamps = PROGRAM_EPISODES.filter((e) => e.type === 'live' && seen.has(Number(e.ref))).length;

    const pages = PROGRAM_UNITS.map((u) => ({
        unit: u,
        eps: PROGRAM_EPISODES.filter((e) => e.unit === u.id),
        progress: unitProgress(u.id, seen, heard, noteUnits),
    }));
    const completed = pages.filter((p) => p.progress.complete).length;
    const founding = attended.length > 0;
    const noticeReady = membership?.path === 'full'
        ? completed === PROGRAM_UNITS.length
        : membership?.path === 'unit' && membership.unitId
            ? pages.find((p) => p.unit.id === membership.unitId)?.progress.complete
            : false;

    return (
        <div className="space-y-8">
            {flash && FLASH[flash] && (
                <p role="status" className="rounded-2xl border border-[#c9a84c] bg-white p-4 text-center font-bold text-[#8a6d1f]">
                    {FLASH[flash]}
                </p>
            )}

            {/* Member card */}
            <section aria-labelledby="passport-heading" className="bg-[#0a0f1e] text-[#faf8f2] rounded-3xl p-6 md:p-8 border-2 border-[#c9a84c]/60">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                        <p className="text-xs font-bold text-[#e3d9b8]/70">{PROGRAM.nameAr}</p>
                        <h1 id="passport-heading" className="text-3xl font-black text-[#c9a84c]">جواز مرفأ</h1>
                        <p className="text-xl font-bold mt-3">{name}</p>
                        {memberNumber ? <p className="text-sm text-[#e3d9b8]">رقم العضوية <span dir="ltr">#{memberNumber}</span></p> : null}
                        <div className="flex flex-wrap gap-2 pt-2">
                            {founding && (
                                <span className="text-xs font-bold rounded-full px-3 py-1 bg-[#c9a84c] text-[#0a0f1e]">{FOUNDING_COHORT_AR}</span>
                            )}
                            {membership && (
                                <span className="text-xs font-bold rounded-full px-3 py-1 border border-[#c9a84c] text-[#c9a84c]">
                                    {CURRENT_COHORT.nameAr} · {PATH_LABEL[membership.path]}
                                    {membership.path === 'unit' && membership.unitId ? `: ${unitName(membership.unitId)}` : ''}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="rounded-2xl border border-[#c9a84c]/40 px-4 py-3">
                            <p className="text-2xl font-black text-[#c9a84c]">{stamps}<span className="text-sm text-[#e3d9b8]"> / {liveTotal}</span></p>
                            <p className="text-xs text-[#e3d9b8]">ختم حضور</p>
                        </div>
                        <div className="rounded-2xl border border-[#c9a84c]/40 px-4 py-3">
                            <p className="text-2xl font-black text-[#c9a84c]">{completed}<span className="text-sm text-[#e3d9b8]"> / {PROGRAM_UNITS.length}</span></p>
                            <p className="text-xs text-[#e3d9b8]">وحدة مكتملة</p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3 mt-5">
                    {cohortReady && (
                        <Link href="/meetings/join" className="rounded-full px-4 py-2 text-sm font-bold bg-[#c9a84c] text-[#0a0f1e] hover:bg-[#e3d9b8]">
                            {membership ? 'تعديل انضمامي' : `انضم إلى ${CURRENT_COHORT.nameAr}`}
                        </Link>
                    )}
                    <Link href="/meetings/passport/letter" className="rounded-full px-4 py-2 text-sm font-bold border border-[#c9a84c] text-[#c9a84c] hover:bg-[#c9a84c] hover:text-[#0a0f1e]">
                        رسالة إنجازي (PDF)
                    </Link>
                    {noticeReady && (
                        <Link href="/meetings/passport/notice" className="rounded-full px-4 py-2 text-sm font-bold border border-[#c9a84c] text-[#c9a84c] hover:bg-[#c9a84c] hover:text-[#0a0f1e]">
                            إفادة الإتمام ←
                        </Link>
                    )}
                </div>

                <p className="text-xs text-[#e3d9b8]/70 mt-5 leading-relaxed">
                    كل لقاء تحضره يضع ختماً في صفحة وحدته، وكل حلقة تستمع إليها تُختم حين تؤكد ذلك.
                    تكتمل الوحدة بحضور أكثر من نصف لقاءاتها، وتسليم ورقة قرار قصيرة.
                    حين تكتمل الوحدات العشر يُفتح لك مقعد في {PROGRAM.capstoneAr}.
                    مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة.
                </p>
            </section>

            {/* Unit pages */}
            <div className="grid md:grid-cols-2 gap-5">
                {pages.map(({ unit, eps, progress: pr }) => {
                    const mine = membership?.path === 'unit' && membership.unitId === unit.id;
                    const note = notes[unit.id];
                    return (
                        <section
                            key={unit.id}
                            id={`unit-${unit.id}`}
                            aria-label={`الوحدة ${unit.id}: ${unit.nameAr}`}
                            className={`bg-white rounded-3xl p-5 border shadow-[0_8px_30px_rgba(10,15,30,0.06)] scroll-mt-28 ${
                                pr.complete || mine ? 'border-[#c9a84c]' : 'border-[#c9a84c]/20'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-xs font-bold text-[#8a6d1f]">الوحدة {unit.id}{mine ? ' · وحدتك' : ''}</p>
                                    <h2 className="font-bold text-[#0a0f1e] text-lg">{unit.nameAr}</h2>
                                    <p className="text-xs text-[#64748b] mt-1">{unit.questionAr}</p>
                                </div>
                                <span className={`shrink-0 text-xs font-bold rounded-full px-3 py-1 border ${
                                    pr.complete ? 'bg-[#c9a84c] border-[#c9a84c] text-[#0a0f1e]' : 'bg-[#faf8f2] border-[#c9a84c]/30 text-[#8a6d1f]'
                                }`}>
                                    {pr.complete ? 'مكتملة' : pr.lives ? `${pr.attended} / ${pr.lives}` : `${pr.listened} / ${pr.modules}`}
                                </span>
                            </div>

                            <ul className="mt-4 space-y-2">
                                {eps.map((e) => {
                                    const live = e.type === 'live';
                                    const n = Number(e.ref);
                                    const stamped = live ? seen.has(n) : heard.has(e.code);
                                    return (
                                        <li key={e.code} className="flex items-center gap-3">
                                            <span aria-hidden="true" className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black ${
                                                stamped
                                                    ? 'bg-[#c9a84c] text-[#0a0f1e] rotate-[-8deg] ring-2 ring-[#c9a84c]/40 ring-offset-2'
                                                    : live
                                                        ? 'border-2 border-dashed border-[#c9a84c]/50 text-[#8a6d1f]'
                                                        : 'border border-dashed border-[#64748b]/40 text-[#64748b]'
                                            }`}>
                                                {stamped ? '✓' : live ? n : '🎧'}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className={`block text-sm leading-snug ${stamped ? 'font-bold text-[#0a0f1e]' : 'text-[#64748b]'}`}>
                                                    {live ? SCHEDULE_DATA[n - 1]?.case ?? e.titleAr : e.titleAr}
                                                </span>
                                                <span className="block text-[11px] text-[#64748b]">
                                                    {live ? (stamped ? 'حضرت · مختوم' : `اللقاء ${n}`) : stamped ? 'استمعت · مختوم' : 'حلقة بودكاست'}
                                                    {' · '}<span dir="ltr">{e.code}</span>
                                                </span>
                                            </span>
                                            {!live && cohortReady && (
                                                <form action={toggleListen}>
                                                    <input type="hidden" name="episode_code" value={e.code} />
                                                    <input type="hidden" name="listened" value={stamped ? '1' : '0'} />
                                                    <button type="submit" className="text-[11px] font-bold rounded-full px-3 py-1 border border-[#c9a84c]/40 text-[#8a6d1f] hover:border-[#c9a84c]">
                                                        {stamped ? 'إلغاء' : 'استمعت'}
                                                    </button>
                                                </form>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>

                            {cohortReady && (
                                <details open={openUnit === unit.id} className="mt-4 rounded-2xl bg-[#faf8f2] border border-[#c9a84c]/20 p-4">
                                    <summary className="cursor-pointer text-sm font-bold text-[#0a0f1e]">
                                        ورقة القرار {note ? '· سُلِّمت ✓' : pr.legacy ? '· اختيارية — اكتملت الوحدة بحضور الموسم الأول' : '· لم تُسلَّم بعد'}
                                    </summary>
                                    <form action={saveDecisionNote} className="mt-3 space-y-3">
                                        <input type="hidden" name="unit_id" value={unit.id} />
                                        <label className="block text-xs text-[#64748b] leading-relaxed">
                                            اختر حالة من هذه الوحدة: ماذا كنت ستقرر لو كنت مكانهم، ولماذا؟ ({NOTE_MIN}–{NOTE_MAX} حرف). لا درجات؛ تُسجَّل «سُلِّمت» فقط.
                                            <textarea
                                                name="body"
                                                required
                                                minLength={NOTE_MIN}
                                                maxLength={NOTE_MAX}
                                                rows={5}
                                                defaultValue={note?.body ?? ''}
                                                className="mt-2 w-full rounded-2xl border border-[#c9a84c]/30 bg-white p-3 text-sm text-[#0a0f1e] focus:border-[#c9a84c] focus:outline-none"
                                            />
                                        </label>
                                        <button type="submit" className="rounded-full px-4 py-2 text-sm font-bold bg-[#c9a84c] text-[#0a0f1e] hover:bg-[#8a6d1f] hover:text-[#faf8f2]">
                                            {note ? 'تحديث الورقة' : 'سلّم الورقة'}
                                        </button>
                                    </form>
                                    {note?.comment && (
                                        <div className="mt-3 rounded-2xl border border-[#c9a84c]/40 bg-white p-3">
                                            <p className="text-xs font-bold text-[#8a6d1f]">تعليق المقدّم</p>
                                            <p className="text-sm text-[#0a0f1e] whitespace-pre-line">{note.comment}</p>
                                        </div>
                                    )}
                                </details>
                            )}
                        </section>
                    );
                })}
            </div>

            <p className="text-center text-sm text-[#64748b]">
                <Link href="/meetings" className="font-bold text-[#8a6d1f] hover:text-[#c9a84c]">العودة إلى جدول اللقاءات</Link>
                {' · '}الحضور يسجّله المقدّم في المجلس؛ إن رأيت لقاءً حضرته بلا ختم فراسلنا.
            </p>
        </div>
    );
}
