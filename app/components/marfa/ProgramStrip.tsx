"use client";

import React from 'react';
import { COLLEGE, PROGRAM, PROGRAM_SEMESTERS, PROGRAM_UNITS, type ProgramPlace } from './programData';

export type ProgramView = 'unit' | 'semester';
export type ProgramFilter = { kind: ProgramView; id: number } | null;

/** True when a meeting/module is outside the current filter (and should be dimmed). */
export function isFilteredOut(place: ProgramPlace | undefined, filter: ProgramFilter): boolean {
    if (!filter) return false;
    if (!place) return true;
    return (filter.kind === 'unit' ? place.unit : place.semester) !== filter.id;
}

interface ProgramStripProps {
    view: ProgramView;
    onViewChange: (view: ProgramView) => void;
    filter: ProgramFilter;
    onFilter: (filter: ProgramFilter) => void;
}

/** College overview above the schedule: ten discipline units (each can be completed alone),
 *  or the four semesters (the suggested path across units). Clicking a tile highlights its episodes below. */
export default function ProgramStrip({ view, onViewChange, filter, onFilter }: ProgramStripProps) {
    const tiles = view === 'unit'
        ? PROGRAM_UNITS.map((u) => ({ id: u.id, eyebrow: `الوحدة ${u.id}`, name: u.nameAr, question: u.questionAr, lives: u.lives, modules: u.modules }))
        : PROGRAM_SEMESTERS.map((s) => ({ id: s.id, eyebrow: `الفصل ${s.id}`, name: s.nameAr, question: s.questionAr, lives: s.lives, modules: s.modules }));

    const tab = (v: ProgramView, label: string) => (
        <button
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => { onViewChange(v); onFilter(null); }}
            className={`px-4 py-1.5 rounded-full text-sm font-bold transition-colors ${
                view === v ? 'bg-[#c9a84c] text-[#0a0f1e]' : 'text-[#e3d9b8] hover:text-[#c9a84c]'
            }`}
        >
            {label}
        </button>
    );

    return (
        <section
            aria-labelledby="program-strip-heading"
            className="bg-[#0a0f1e] text-[#faf8f2] rounded-3xl p-6 md:p-8 space-y-5"
        >
            <div className="space-y-2 text-center">
                <p className="text-xs font-bold text-[#e3d9b8]/70">{PROGRAM.nameAr}</p>
                <h3 id="program-strip-heading" className="text-2xl font-bold text-[#c9a84c]">
                    {COLLEGE.nameAr}
                </h3>
                <p className="text-sm text-[#e3d9b8] leading-relaxed max-w-2xl mx-auto">
                    {COLLEGE.descriptionAr}
                </p>
                <p className="text-xs text-[#e3d9b8]/70">
                    مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة. لا درجات علمية ولا شهادات رسمية.
                </p>
            </div>

            <div className="flex flex-wrap justify-center items-center gap-3">
                <a
                    href="/meetings/passport"
                    className="px-4 py-1.5 rounded-full text-sm font-bold border border-[#c9a84c] text-[#c9a84c] hover:bg-[#c9a84c] hover:text-[#0a0f1e] transition-colors"
                >
                    جوازي في مرفأ ←
                </a>
                <div role="tablist" aria-label="طريقة العرض" className="inline-flex gap-1 rounded-full border border-[#c9a84c]/40 p-1">
                    {tab('unit', 'الوحدات')}
                    {tab('semester', 'المسار المقترح (الفصول)')}
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {tiles.map((t) => {
                    const active = filter?.kind === view && filter.id === t.id;
                    return (
                        <button
                            key={`${view}-${t.id}`}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onFilter(active ? null : { kind: view, id: t.id })}
                            className={`text-right rounded-2xl p-4 border transition-colors ${
                                active
                                    ? 'bg-[#c9a84c] border-[#c9a84c] text-[#0a0f1e]'
                                    : 'bg-[#0a0f1e] border-[#c9a84c]/40 hover:border-[#c9a84c]'
                            }`}
                        >
                            <span className={`block text-xs font-bold ${active ? 'text-[#0a0f1e]' : 'text-[#c9a84c]'}`}>
                                {t.eyebrow}
                            </span>
                            <span className="block font-bold mt-1">{t.name}</span>
                            <span className={`block text-xs mt-1 leading-relaxed ${active ? 'text-[#0a0f1e]' : 'text-[#e3d9b8]'}`}>
                                {t.question}
                            </span>
                            <span className={`block text-xs mt-2 ${active ? 'text-[#0a0f1e]' : 'text-[#e3d9b8]/70'}`}>
                                {t.lives} لقاءات · {t.modules} موديولات
                                {view === 'unit' && ' · إفادة إتمام'}
                            </span>
                        </button>
                    );
                })}
                {view === 'semester' && (
                    <div className="col-span-2 md:col-span-1 rounded-2xl p-4 border border-dashed border-[#c9a84c]/60 text-right">
                        <span className="block text-xs font-bold text-[#c9a84c]">الختام</span>
                        <span className="block font-bold mt-1">{PROGRAM.capstoneAr}</span>
                        <span className="block text-xs mt-1 leading-relaxed text-[#e3d9b8]">
                            يعرض كل مشارك قراره أمام المجلس، مستخدماً أداة من كل فصل.
                        </span>
                    </div>
                )}
            </div>

            <p className="text-xs text-[#e3d9b8]/70 text-center">
                {view === 'unit'
                    ? 'كل وحدة قائمة بذاتها ويمكن إتمامها وحدها. المسار الكامل = الوحدات العشر + المجلس الختامي. اضغط على وحدة لتمييز حالاتها.'
                    : 'الفصول ترتيب مقترح يمر على الوحدات كلها. اضغط على فصل لتمييز حلقاته. اللقاءات الحالية تستمر بمواعيدها.'}
            </p>
        </section>
    );
}
