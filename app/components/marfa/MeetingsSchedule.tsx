"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Card from '../ui/Card';
import { SCHEDULE_DATA, formatDate, getFridayDates, getThisFridayIndex } from './scheduleData';
import AcademicModulesSection from './AcademicModulesSection';
import ProgramStrip, { isFilteredOut, type ProgramFilter, type ProgramView } from './ProgramStrip';
import EducationalDisclaimer from './EducationalDisclaimer';
import { MEETING_PROGRAM, STUDENT_SHEETS, unitName } from './programData';

const METHOD_STEPS = [
    {
        step: "1. عرض الحالة (15 دقيقة)",
        description: "عرض القصة، الأرقام، والظروف المحيطة بها."
    },
    {
        step: "2. العصف الذهني (30 دقيقة)",
        description: "\"لو كنت مكان المدير، ماذا ستفعل؟\" (هنا يبدأ الاشتباك الفكري بين أصحاب الأفكار والمستثمرين)."
    },
    {
        step: "3. تطبيق المحاكاة (30 دقيقة)",
        description: "إسقاط الحالة على مشاريع الحضور. (مثلاً: كيف نطبق استراتيجية أمازون في توصيل طلبات Bakery في حائل؟)."
    },
    {
        step: "4. الخلاصة (15 دقيقة)",
        description: "استخراج 3 دروس مستفادة قابلة للتنفيذ فوراً."
    }
];

function LockedUnit({ unit, block = false }: { unit?: number; block?: boolean }) {
    return (
        <a
            href={unit ? `/meetings?unit=${unit}#subscribe` : '/meetings#subscribe'}
            className={`${block ? 'flex-1 flex justify-center px-3 py-3 rounded-xl' : 'inline-flex px-3 py-2 rounded-lg'} items-center gap-1 bg-[#faf8f2] border border-[#c9a84c]/30 text-[#8a6d1f] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors`}
        >
            🔒 سجّل في الوحدة
        </a>
    );
}

export default function MeetingsSchedule({ unlocked = 'all' }: { unlocked?: number[] | 'all' }) {
    const scheduleDates = useMemo(() => getFridayDates(), []);
    const thisFridayIdx = useMemo(() => getThisFridayIndex(), []);
    const [view, setView] = useState<ProgramView>('unit');
    const [filter, setFilter] = useState<ProgramFilter>(null);
    const dimmed = (idx: number) => isFilteredOut(MEETING_PROGRAM[idx + 1], filter);
    const open = (idx: number) => unlocked === 'all' || unlocked.includes(MEETING_PROGRAM[idx + 1]?.unit);
    const unitOf = (idx: number) => MEETING_PROGRAM[idx + 1]?.unit;

    return (
        <div className="space-y-12">
            {/* Intro / Philosophy */}
            <div className="text-center space-y-4 max-w-3xl mx-auto">
                <h2 className="text-3xl font-bold text-[#c9a84c]">
                    منهج دراسة الحالة - The Case Study Method
                </h2>
                <p className="text-[#64748b] leading-relaxed text-lg">
                    تحويل اللقاءات إلى دراسات حالة هو الأسلوب المتبع في الجامعات العريقة، وهو الأنسب لبيئة "مرفأ" لتعزيز تبادل الخبرات.
                    في كل لقاء، سنناقش مشروعاً واقعياً وتحديات حقيقية.
                </p>
            </div>

            {/* Steps Cards */}
            <div className="grid md:grid-cols-4 gap-4">
                {METHOD_STEPS.map((item, idx) => (
                    <Card key={idx} className="p-6 relative overflow-hidden group bg-white border border-[#c9a84c]/20 rounded-3xl shadow-[0_8px_30px_rgba(10,15,30,0.06)] hover:border-[#c9a84c]/40 transition-all duration-300">
                        <div className="absolute top-0 right-0 p-4 opacity-[0.04] font-black text-6xl text-[#c9a84c]">
                            {idx + 1}
                        </div>
                        <h3 className="font-bold text-lg mb-2 text-[#c9a84c]">{item.step.split(':')[0]}</h3>
                        <p className="text-sm text-[#64748b]">{item.description}</p>
                    </Card>
                ))}
            </div>

            <ProgramStrip view={view} onViewChange={setView} filter={filter} onFilter={setFilter} />

            {/* Schedule Table */}
            <Card className="overflow-hidden bg-white border border-[#c9a84c]/20 rounded-3xl shadow-[0_8px_30px_rgba(10,15,30,0.06)]">
                <div className="p-6 border-b border-[#c9a84c]/10">
                    <h3 className="text-xl font-bold text-[#0a0f1e]">جدول لقاءات مرفأ ({SCHEDULE_DATA.length} لقاءً أسبوعياً)</h3>
                    <p className="text-sm text-[#64748b] mt-1">
                        تبدأ من {formatDate(scheduleDates[0])} | كل يوم جمعة (أسبوعياً)
                    </p>
                </div>
                <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-right">
                        <thead className="bg-[#faf8f2] text-[#c9a84c]">
                            <tr>
                                <th className="p-4 whitespace-nowrap">اللقاء</th>
                                <th className="p-4 whitespace-nowrap">التاريخ</th>
                                <th className="p-4 whitespace-nowrap">موضوع الـ MBA</th>
                                <th className="p-4 whitespace-nowrap">دراسة الحالة (The Case)</th>
                                <th className="p-4 min-w-[300px]">التحدي الذي سنناقشه</th>
                                <th className="p-4 whitespace-nowrap">ملف PDF</th>
                                <th className="p-4 whitespace-nowrap">النسخة العربية</th>
                                <th className="p-4 whitespace-nowrap">المجلس</th>
                                <th className="p-4 whitespace-nowrap">قاموس</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#c9a84c]/10">
                            {SCHEDULE_DATA.map((row, idx) => (
                                <tr key={idx} className={`hover:bg-[#c9a84c]/5 transition-opacity ${dimmed(idx) ? 'opacity-30' : ''}`}>
                                    <td className="p-4 font-medium text-[#64748b]">
                                        <span className="block whitespace-nowrap">{row.encounter}</span>
                                        {MEETING_PROGRAM[idx + 1] && (
                                            <>
                                                <span className="mt-1 block text-[11px] font-bold text-[#0a0f1e]">
                                                    {unitName(MEETING_PROGRAM[idx + 1].unit)}
                                                </span>
                                                <span className="mt-1 inline-block text-[11px] font-bold text-[#8a6d1f] bg-[#faf8f2] border border-[#c9a84c]/30 rounded-full px-2 py-0.5 whitespace-nowrap">
                                                    الفصل {MEETING_PROGRAM[idx + 1].semester} · <span dir="ltr">{MEETING_PROGRAM[idx + 1].code}</span>
                                                </span>
                                            </>
                                        )}
                                    </td>
                                    <td className="p-4 text-[#c9a84c] font-bold whitespace-nowrap" dir="ltr">
                                        {formatDate(scheduleDates[idx])}
                                    </td>
                                    <td className="p-4 text-[#c9a84c] font-bold">{row.topic}</td>
                                    <td className="p-4 font-semibold text-[#0a0f1e]">
                                        {row.case}
                                        {STUDENT_SHEETS[idx + 1] && idx <= thisFridayIdx && open(idx) && (
                                            <a
                                                href={STUDENT_SHEETS[idx + 1]}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mt-2 flex w-fit items-center gap-1 px-2 py-1 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#8a6d1f] text-xs font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                            >
                                                📝 ورقة المشارك
                                            </a>
                                        )}
                                    </td>
                                    <td className="p-4 text-sm text-[#64748b] leading-relaxed">{row.challenge}</td>
                                    <td className="p-4">
                                        {!open(idx) ? <LockedUnit unit={unitOf(idx)} /> : idx <= thisFridayIdx ? (
                                            <a
                                                href={row.pdf}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                            >
                                                📄 PDF
                                            </a>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-3 py-2 bg-[#f5f5f5] border border-[#c9a84c]/10 rounded-lg text-[#64748b] text-sm">
                                                🔒 قريباً
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        {!open(idx) ? <LockedUnit unit={unitOf(idx)} /> : idx <= thisFridayIdx ? (
                                            <a
                                                href={row.arPdf}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                            >
                                                📄 عربي
                                            </a>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-3 py-2 bg-[#f5f5f5] border border-[#c9a84c]/10 rounded-lg text-[#64748b] text-sm">
                                                🔒 قريباً
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        {!open(idx) ? <LockedUnit unit={unitOf(idx)} /> : (
                                        <Link
                                            href={`/meetings/majlis/${idx + 1}`}
                                            className="inline-flex items-center gap-1 px-3 py-2 bg-[#c9a84c]/10 border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/20 transition-colors"
                                        >
                                            🏛️ المجلس الاستشاري
                                        </Link>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <Link
                                            href="/learn/glossary"
                                            className="inline-flex items-center gap-1 px-3 py-2 bg-[#fdf9ef] border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                        >
                                            📚 مصطلحات
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* ── Mobile: stacked cards ── */}
                <div className="md:hidden divide-y divide-[#c9a84c]/10">
                    {SCHEDULE_DATA.map((row, idx) => (
                        <div key={idx} className={`p-5 space-y-3 transition-opacity ${dimmed(idx) ? 'opacity-30' : ''}`}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-[#64748b] bg-[#faf8f2] border border-[#c9a84c]/20 rounded-full px-3 py-1">
                                        {row.encounter}
                                    </span>
                                    {MEETING_PROGRAM[idx + 1] && (
                                        <span className="text-[11px] font-bold text-[#8a6d1f] border border-[#c9a84c]/30 rounded-full px-2 py-1">
                                            {unitName(MEETING_PROGRAM[idx + 1].unit)} · الفصل {MEETING_PROGRAM[idx + 1].semester} · <span dir="ltr">{MEETING_PROGRAM[idx + 1].code}</span>
                                        </span>
                                    )}
                                </span>
                                <span className="text-sm text-[#c9a84c] font-bold whitespace-nowrap" dir="ltr">
                                    {formatDate(scheduleDates[idx])}
                                </span>
                            </div>
                            <div>
                                <span className="text-xs font-bold text-[#c9a84c]">{row.topic}</span>
                                <h4 className="font-bold text-[#0a0f1e] mt-1 leading-snug">{row.case}</h4>
                            </div>
                            <p className="text-sm text-[#64748b] leading-relaxed">{row.challenge}</p>
                            {STUDENT_SHEETS[idx + 1] && idx <= thisFridayIdx && open(idx) && (
                                <a
                                    href={STUDENT_SHEETS[idx + 1]}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-xl text-[#8a6d1f] text-sm font-bold"
                                >
                                    📝 ورقة المشارك
                                </a>
                            )}
                            {!open(idx) ? (
                                <div className="flex pt-1"><LockedUnit unit={unitOf(idx)} block /></div>
                            ) : idx <= thisFridayIdx ? (
                                <div className="flex gap-3 pt-1">
                                    <a
                                        href={row.pdf}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-3 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-xl text-[#c9a84c] text-sm font-bold active:bg-[#c9a84c]/10 transition-colors"
                                    >
                                        📄 PDF
                                    </a>
                                    <a
                                        href={row.arPdf}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-3 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-xl text-[#c9a84c] text-sm font-bold active:bg-[#c9a84c]/10 transition-colors"
                                    >
                                        📄 عربي
                                    </a>
                                    <Link
                                        href={`/meetings/majlis/${idx + 1}`}
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-3 bg-[#c9a84c]/10 border border-[#c9a84c]/30 rounded-xl text-[#c9a84c] text-sm font-bold active:bg-[#c9a84c]/20 transition-colors"
                                    >
                                        🏛️ المجلس الاستشاري
                                    </Link>
                                    <Link
                                        href="/learn/glossary"
                                        className="inline-flex items-center justify-center gap-1 px-3 py-3 bg-[#fdf9ef] border border-[#c9a84c]/30 rounded-xl text-[#c9a84c] text-sm font-bold active:bg-[#c9a84c]/10 transition-colors"
                                    >
                                        📚
                                    </Link>
                                </div>
                            ) : (
                                <div className="flex pt-1">
                                    <span className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-3 bg-[#f5f5f5] border border-[#c9a84c]/10 rounded-xl text-[#64748b] text-sm">
                                        🔒 قريباً
                                    </span>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </Card>
            <AcademicModulesSection filter={filter} unlocked={unlocked} />
            <EducationalDisclaimer />
        </div>
    );
}
