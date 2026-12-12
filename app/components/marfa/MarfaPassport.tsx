import React from 'react';
import Link from 'next/link';
import { PROGRAM, PROGRAM_EPISODES, PROGRAM_UNITS } from './programData';
import { SCHEDULE_DATA } from './scheduleData';

interface MarfaPassportProps {
    name: string;
    memberNumber: number | null;
    /** Live meeting numbers (1-based) the member attended. */
    attended: number[];
}

/** «جواز مرفأ»: a member card plus one page per unit, stamped for every live meeting attended.
 *  Podcast/academic episodes are listed but not stamped yet (no attendance record exists for them). */
export default function MarfaPassport({ name, memberNumber, attended }: MarfaPassportProps) {
    const seen = new Set(attended);
    const liveTotal = PROGRAM_EPISODES.filter((e) => e.type === 'live').length;
    const stamps = PROGRAM_EPISODES.filter((e) => e.type === 'live' && seen.has(Number(e.ref))).length;

    const pages = PROGRAM_UNITS.map((u) => {
        const eps = PROGRAM_EPISODES.filter((e) => e.unit === u.id);
        const lives = eps.filter((e) => e.type === 'live');
        const done = lives.filter((e) => seen.has(Number(e.ref))).length;
        return { unit: u, eps, lives: lives.length, done, sealed: lives.length > 0 && done === lives.length };
    });
    const sealed = pages.filter((p) => p.sealed).length;

    return (
        <div className="space-y-8">
            {/* Member card */}
            <section
                aria-labelledby="passport-heading"
                className="bg-[#0a0f1e] text-[#faf8f2] rounded-3xl p-6 md:p-8 border-2 border-[#c9a84c]/60"
            >
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                        <p className="text-xs font-bold text-[#e3d9b8]/70">{PROGRAM.nameAr}</p>
                        <h1 id="passport-heading" className="text-3xl font-black text-[#c9a84c]">جواز مرفأ</h1>
                        <p className="text-xl font-bold mt-3">{name}</p>
                        <p className="text-sm text-[#e3d9b8]">
                            {memberNumber ? <>رقم العضوية <span dir="ltr">#{memberNumber}</span> · </> : null}
                            الدفعة الأولى (الموسم الأول)
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="rounded-2xl border border-[#c9a84c]/40 px-4 py-3">
                            <p className="text-2xl font-black text-[#c9a84c]">{stamps}<span className="text-sm text-[#e3d9b8]"> / {liveTotal}</span></p>
                            <p className="text-xs text-[#e3d9b8]">ختم حضور</p>
                        </div>
                        <div className="rounded-2xl border border-[#c9a84c]/40 px-4 py-3">
                            <p className="text-2xl font-black text-[#c9a84c]">{sealed}<span className="text-sm text-[#e3d9b8]"> / {PROGRAM_UNITS.length}</span></p>
                            <p className="text-xs text-[#e3d9b8]">صفحة مكتملة</p>
                        </div>
                    </div>
                </div>
                <p className="text-xs text-[#e3d9b8]/70 mt-5 leading-relaxed">
                    كل لقاء تحضره يضع ختماً في صفحة وحدته. تكتمل الصفحة حين تُختم كل لقاءاتها، وحين تكتمل الصفحات العشر يُفتح لك مقعد في {PROGRAM.capstoneAr}.
                    مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة.
                </p>
            </section>

            {/* Unit pages */}
            <div className="grid md:grid-cols-2 gap-5">
                {pages.map(({ unit, eps, lives, done, sealed: isSealed }) => (
                    <section
                        key={unit.id}
                        aria-label={`الوحدة ${unit.id}: ${unit.nameAr}`}
                        className={`bg-white rounded-3xl p-5 border shadow-[0_8px_30px_rgba(10,15,30,0.06)] ${
                            isSealed ? 'border-[#c9a84c]' : 'border-[#c9a84c]/20'
                        }`}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold text-[#8a6d1f]">الوحدة {unit.id}</p>
                                <h2 className="font-bold text-[#0a0f1e] text-lg">{unit.nameAr}</h2>
                                <p className="text-xs text-[#64748b] mt-1">{unit.questionAr}</p>
                            </div>
                            <span
                                className={`shrink-0 text-xs font-bold rounded-full px-3 py-1 border ${
                                    isSealed
                                        ? 'bg-[#c9a84c] border-[#c9a84c] text-[#0a0f1e]'
                                        : 'bg-[#faf8f2] border-[#c9a84c]/30 text-[#8a6d1f]'
                                }`}
                            >
                                {isSealed ? 'مكتملة' : lives ? `${done} / ${lives}` : 'حلقات فقط'}
                            </span>
                        </div>

                        <ul className="mt-4 space-y-2">
                            {eps.map((e) => {
                                const live = e.type === 'live';
                                const n = Number(e.ref);
                                const stamped = live && seen.has(n);
                                return (
                                    <li key={e.code} className="flex items-center gap-3">
                                        <span
                                            aria-hidden="true"
                                            className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black ${
                                                stamped
                                                    ? 'bg-[#c9a84c] text-[#0a0f1e] rotate-[-8deg] ring-2 ring-[#c9a84c]/40 ring-offset-2'
                                                    : live
                                                        ? 'border-2 border-dashed border-[#c9a84c]/50 text-[#8a6d1f]'
                                                        : 'border border-[#64748b]/30 text-[#64748b]'
                                            }`}
                                        >
                                            {stamped ? '✓' : live ? n : '🎧'}
                                        </span>
                                        <span className="min-w-0">
                                            <span className={`block text-sm leading-snug ${stamped ? 'font-bold text-[#0a0f1e]' : 'text-[#64748b]'}`}>
                                                {live ? SCHEDULE_DATA[n - 1]?.case ?? e.titleAr : e.titleAr}
                                            </span>
                                            <span className="block text-[11px] text-[#64748b]">
                                                {live ? (stamped ? 'حضرت · مختوم' : `اللقاء ${n}`) : 'حلقة بودكاست · تُختم مع الموسم الثاني'}
                                                {' · '}<span dir="ltr">{e.code}</span>
                                            </span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
            </div>

            <p className="text-center text-sm text-[#64748b]">
                <Link href="/meetings" className="font-bold text-[#8a6d1f] hover:text-[#c9a84c]">العودة إلى جدول اللقاءات</Link>
                {' · '}الحضور يسجّله المقدّم في المجلس؛ إن رأيت لقاءً حضرته بلا ختم فراسلنا.
            </p>
        </div>
    );
}
