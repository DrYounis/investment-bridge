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
export const NOTE_MAX = 4000;

export interface UnitProgress {
    lives: number;
    attended: number;
    modules: number;
    listened: number;
    noteSubmitted: boolean;
    /** Live requirement: more than half of the unit's live meetings, or at least half of its episodes for podcast-only units. */
    attendanceMet: boolean;
    complete: boolean;
}

/** A unit is complete when its attendance requirement is met and its decision note is submitted.
 *  Attendance: more than half of its live meetings; a unit with no live meetings needs at least half of its episodes heard (some may be on hold). */
export function unitProgress(unitId: number, attended: Set<number>, listened: Set<string>, notes: Set<number>): UnitProgress {
    const eps = PROGRAM_EPISODES.filter((e) => e.unit === unitId);
    const lives = eps.filter((e) => e.type === 'live');
    const mods = eps.filter((e) => e.type === 'module');
    const att = lives.filter((e) => attended.has(Number(e.ref))).length;
    const lis = mods.filter((e) => listened.has(e.code)).length;
    const attendanceMet = lives.length > 0 ? att * 2 > lives.length : mods.length > 0 && lis * 2 >= mods.length;
    const noteSubmitted = notes.has(unitId);
    return { lives: lives.length, attended: att, modules: mods.length, listened: lis, noteSubmitted, attendanceMet, complete: attendanceMet && noteSubmitted };
}

export const MODULE_CODES = new Set(PROGRAM_EPISODES.filter((e) => e.type === 'module').map((e) => e.code));
export const UNIT_IDS = new Set(PROGRAM_UNITS.map((u) => u.id));
