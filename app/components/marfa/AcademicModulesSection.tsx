"use client";

import React from 'react';
import Card from '../ui/Card';
import { PUBLISHED_ACADEMIC_MODULES, type AcademicModuleSourceType } from './scheduleData';
import { MODULE_PROGRAM, unitName } from './programData';
import { isFilteredOut, type ProgramFilter } from './ProgramStrip';

const SOURCE_LABEL: Record<AcademicModuleSourceType, string> = {
    fictional: 'حالة افتراضية',
    disguised: 'حالة مُقنَّعة',
    'public-record': 'وقائع منشورة',
};

export default function AcademicModulesSection({ filter = null, unlocked = 'all' }: { filter?: ProgramFilter; unlocked?: number[] | 'all' }) {
    const open = (mod: string) => unlocked === 'all' || unlocked.includes(MODULE_PROGRAM[mod]?.unit);
    if (PUBLISHED_ACADEMIC_MODULES.length === 0) return null;

    // Group by subject, keeping the order of ACADEMIC_MODULES (already sorted by module id).
    const groups: { subject: string; items: typeof PUBLISHED_ACADEMIC_MODULES }[] = [];
    for (const m of PUBLISHED_ACADEMIC_MODULES) {
        const g = groups.find((x) => x.subject === m.subject);
        if (g) g.items.push(m);
        else groups.push({ subject: m.subject, items: [m] });
    }

    return (
        <section className="space-y-6" aria-labelledby="academic-modules-heading">
            <div className="text-center space-y-2 max-w-3xl mx-auto">
                <h3 id="academic-modules-heading" className="text-2xl font-bold text-[#c9a84c]">
                    الموديولات الأكاديمية
                </h3>
                <p className="text-sm text-[#64748b] leading-relaxed">
                    حالات تعليمية بمنهج الـ MBA، تُدرَّس بالأسلوب نفسه، وهي منفصلة عن حالات الشركات الحقيقية في الجدول أعلاه.
                    التقييم بالحضور فقط.
                </p>
            </div>

            {groups.map((g) => (
                <Card
                    key={g.subject}
                    className="overflow-hidden bg-white border border-[#c9a84c]/20 rounded-3xl shadow-[0_8px_30px_rgba(10,15,30,0.06)]"
                >
                    <div className="p-5 border-b border-[#c9a84c]/10 flex items-center justify-between gap-2">
                        <h4 className="font-bold text-[#0a0f1e]" dir="ltr">{g.subject}</h4>
                        <span className="text-xs font-bold text-[#0a0f1e] bg-[#c9a84c]/20 border border-[#c9a84c]/40 rounded-full px-3 py-1">
                            أكاديمي
                        </span>
                    </div>
                    <div className="divide-y divide-[#c9a84c]/10">
                        {g.items.map((m) => (
                            <div key={m.module} className={`p-5 space-y-2 transition-opacity ${isFilteredOut(MODULE_PROGRAM[m.module], filter) ? 'opacity-30' : ''}`}>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs text-[#64748b] border border-[#c9a84c]/20 rounded-full px-3 py-1">
                                        {SOURCE_LABEL[m.sourceType]}
                                    </span>
                                    {MODULE_PROGRAM[m.module] && (
                                        <span className="text-xs font-bold text-[#8a6d1f] bg-[#faf8f2] border border-[#c9a84c]/30 rounded-full px-3 py-1">
                                            {unitName(MODULE_PROGRAM[m.module].unit)} · الفصل {MODULE_PROGRAM[m.module].semester} · <span dir="ltr">{MODULE_PROGRAM[m.module].code}</span>
                                        </span>
                                    )}
                                </div>
                                <h5 className="font-bold text-[#0a0f1e] leading-snug">{m.titleAr}</h5>
                                <p className="text-sm text-[#64748b]" dir="ltr">{m.titleEn}</p>
                                <p className="text-sm text-[#64748b] leading-relaxed">
                                    <span className="font-bold text-[#0a0f1e]">مخرج التعلم: </span>{m.learningOutcome}
                                </p>
                                <p className="text-sm text-[#64748b] leading-relaxed">
                                    <span className="font-bold text-[#0a0f1e]">نقطة القرار: </span>{m.decisionPoint}
                                </p>
                                {!open(m.module) ? (
                                    <a
                                        href={`/meetings?unit=${MODULE_PROGRAM[m.module]?.unit ?? ''}#subscribe`}
                                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#8a6d1f] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                    >
                                        🔒 سجّل في الوحدة
                                    </a>
                                ) : (
                                <div className="flex gap-3 pt-1">
                                    <a
                                        href={m.arPdf}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                    >
                                        📄 عربي
                                    </a>
                                    {m.pdf !== m.arPdf && (
                                        <a
                                            href={m.pdf}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 px-3 py-2 bg-[#faf8f2] border border-[#c9a84c]/30 rounded-lg text-[#c9a84c] text-sm font-bold hover:bg-[#c9a84c]/10 transition-colors"
                                        >
                                            📄 PDF
                                        </a>
                                    )}
                                </div>
                                )}
                            </div>
                        ))}
                    </div>
                </Card>
            ))}
        </section>
    );
}
