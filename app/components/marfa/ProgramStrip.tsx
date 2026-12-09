"use client";

import React from 'react';
import { PROGRAM, PROGRAM_SEMESTERS } from './programData';

interface ProgramStripProps {
    selected: number | null;
    onSelect: (semester: number | null) => void;
}

/** Programme overview above the schedule: name, goal, four semesters and the capstone.
 *  Clicking a semester highlights its meetings in the table below. */
export default function ProgramStrip({ selected, onSelect }: ProgramStripProps) {
    return (
        <section
            aria-labelledby="program-strip-heading"
            className="bg-[#0a0f1e] text-[#faf8f2] rounded-3xl p-6 md:p-8 space-y-5"
        >
            <div className="space-y-2 text-center">
                <h3 id="program-strip-heading" className="text-2xl font-bold text-[#c9a84c]">
                    {PROGRAM.nameAr}
                </h3>
                <p className="text-sm text-[#e3d9b8] leading-relaxed max-w-2xl mx-auto">
                    {PROGRAM.goalAr}
                </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {PROGRAM_SEMESTERS.map((s) => {
                    const active = selected === s.id;
                    return (
                        <button
                            key={s.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onSelect(active ? null : s.id)}
                            className={`text-right rounded-2xl p-4 border transition-colors ${
                                active
                                    ? 'bg-[#c9a84c] border-[#c9a84c] text-[#0a0f1e]'
                                    : 'bg-[#0a0f1e] border-[#c9a84c]/40 hover:border-[#c9a84c]'
                            }`}
                        >
                            <span className={`block text-xs font-bold ${active ? 'text-[#0a0f1e]' : 'text-[#c9a84c]'}`}>
                                الفصل {s.id}
                            </span>
                            <span className="block font-bold mt-1">{s.nameAr}</span>
                            <span className={`block text-xs mt-1 leading-relaxed ${active ? 'text-[#0a0f1e]' : 'text-[#e3d9b8]'}`}>
                                {s.questionAr}
                            </span>
                            <span className={`block text-xs mt-2 ${active ? 'text-[#0a0f1e]' : 'text-[#e3d9b8]/70'}`}>
                                {s.lives} لقاءات · {s.modules} موديولات
                            </span>
                        </button>
                    );
                })}
                <div className="col-span-2 md:col-span-1 rounded-2xl p-4 border border-dashed border-[#c9a84c]/60 text-right">
                    <span className="block text-xs font-bold text-[#c9a84c]">الختام</span>
                    <span className="block font-bold mt-1">{PROGRAM.capstoneAr}</span>
                    <span className="block text-xs mt-1 leading-relaxed text-[#e3d9b8]">
                        يعرض كل مشارك قراره أمام المجلس، مستخدماً أداة من كل فصل.
                    </span>
                </div>
            </div>

            <p className="text-xs text-[#e3d9b8]/70 text-center">
                اضغط على فصل لتمييز لقاءاته في الجدول. اللقاءات الحالية تستمر بمواعيدها، والرقم بجانب كل لقاء هو مكانه في البرنامج.
            </p>
        </section>
    );
}
