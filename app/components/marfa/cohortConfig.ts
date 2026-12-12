// Cohort and passport rules shared by the passport page, the join page and the server actions.
// See docs/curriculum/COHORT_PLAN.md.
import { PROGRAM_EPISODES, PROGRAM_UNITS } from './programData';

export const CURRENT_COHORT = { key: 'season-2', nameAr: 'الدفعة الثانية — الموسم الثاني' } as const;
/** Members with any Season-1 attendance belong to the founding cohort. */
export const FOUNDING_COHORT_AR = 'الدفعة المؤسِّسة';

export type CohortPath = 'full' | 'unit' | 'guest';
export const PATH_LABEL: Record<CohortPath, string> = {
    full: 'المسار الكامل',
    unit: 'وحدة واحدة',
    guest: 'مقعد ضيف',
};

export const NOTE_MIN = 100;

/** Decision notes started on 12 Dec 2026, after live meetings 1–11 (Season 1) were held.
 *  A unit whose attendance requirement is met by those earlier meetings alone is complete without a note. */
export const NOTES_REQUIRED_FROM_MEETING = 12;
export const NOTE_MAX = 4000;

export interface UnitProgress {
    lives: number;
    attended: number;
    modules: number;
    listened: number;
    noteSubmitted: boolean;
    /** Live requirement: more than half of the unit's live meetings, or at least half of its episodes for podcast-only units. */
    attendanceMet: boolean;
    /** Complete on Season-1 attendance alone (held before decision notes existed). */
    legacy: boolean;
    complete: boolean;
}

/** A unit is complete when its attendance requirement is met and its decision note is submitted,
 *  or when that requirement was already met by meetings held before notes existed (see NOTES_REQUIRED_FROM_MEETING).
 *  Attendance: more than half of its live meetings; a unit with no live meetings needs at least half of its episodes heard (some may be on hold). */
export function unitProgress(unitId: number, attended: Set<number>, listened: Set<string>, notes: Set<number>): UnitProgress {
    const eps = PROGRAM_EPISODES.filter((e) => e.unit === unitId);
    const lives = eps.filter((e) => e.type === 'live');
    const mods = eps.filter((e) => e.type === 'module');
    const att = lives.filter((e) => attended.has(Number(e.ref))).length;
    const lis = mods.filter((e) => listened.has(e.code)).length;
    const attendanceMet = lives.length > 0 ? att * 2 > lives.length : mods.length > 0 && lis * 2 >= mods.length;
    const noteSubmitted = notes.has(unitId);
    const earlyAtt = lives.filter((e) => Number(e.ref) < NOTES_REQUIRED_FROM_MEETING && attended.has(Number(e.ref))).length;
    const legacy = lives.length > 0 && earlyAtt * 2 > lives.length;
    return { lives: lives.length, attended: att, modules: mods.length, listened: lis, noteSubmitted, attendanceMet, legacy, complete: attendanceMet && (noteSubmitted || legacy) };
}

export const MODULE_CODES = new Set(PROGRAM_EPISODES.filter((e) => e.type === 'module').map((e) => e.code));
export const UNIT_IDS = new Set(PROGRAM_UNITS.map((u) => u.id));
