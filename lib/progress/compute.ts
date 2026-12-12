import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { getMeetingAccess } from '@/lib/payments/meetingAccess';
import { CURRENT_COHORT, FOUNDING_COHORT_AR, PATH_LABEL, unitProgress, type CohortPath } from '@/app/components/marfa/cohortConfig';
import { PROGRAM_EPISODES, PROGRAM_UNITS } from '@/app/components/marfa/programData';

export interface UnitLine {
    id: number;
    nameAr: string;
    complete: boolean;
    inPath: boolean;
    /** Short Arabic status for incomplete units, e.g. «حضرت 1 من 2 · تبقّى لقاء وورقة القرار». */
    status: string;
    /** How many steps remain (0 when complete) — used to pick the next step. */
    remaining: number;
}

export interface MemberProgress {
    profileId: string;
    name: string;
    email: string | null;
    memberNumber: number | null;
    cohortLine: string;
    pathUnits: number[];
    completedInPath: number[];
    pct: number;
    engaged: number;
    totalEpisodes: number;
    notes: number;
    units: UnitLine[];
    next: UnitLine | null;
    lastActivity: Date | null;
}

const steps = (n: number, one: string, two: string, many: string) => (n === 1 ? one : n === 2 ? two : `${n} ${many}`);

/** Everything the «رسالة إنجاز» shows, read with the service client (works from cron and admin). */
export async function computeProgress(profileId: string): Promise<MemberProgress | null> {
    const db = createServiceClient();
    const [{ data: profile }, att, lis, nts, member] = await Promise.all([
        db.from('profiles').select('full_name, email, student_number').eq('id', profileId).maybeSingle(),
        db.from('majlis_attendance').select('meeting_number, attended_at').eq('profile_id', profileId),
        db.from('episode_listens').select('episode_code, listened_at').eq('profile_id', profileId),
        db.from('unit_decision_notes').select('unit_id, updated_at').eq('profile_id', profileId),
        db.from('cohort_members').select('path, unit_id').eq('profile_id', profileId).eq('cohort', CURRENT_COHORT.key).maybeSingle(),
    ]);
    if (!profile) return null;

    const attended = new Set((att.data ?? []).map((r) => Number(r.meeting_number)));
    const listened = new Set((lis.data ?? []).map((r) => String(r.episode_code)));
    const noted = new Set((nts.data ?? []).map((r) => Number(r.unit_id)));

    // Path: chosen unit, else paid units, else the full path.
    const path = (member.data?.path ?? null) as CohortPath | null;
    const access = await getMeetingAccess(profileId, profile.email);
    let pathUnits = PROGRAM_UNITS.map((u) => u.id);
    if (path === 'unit' && member.data?.unit_id) pathUnits = [Number(member.data.unit_id)];
    else if (!access.full && access.units.length) pathUnits = [...access.units].sort((a, b) => a - b);

    const units: UnitLine[] = PROGRAM_UNITS.map((u) => {
        const p = unitProgress(u.id, attended, listened, noted);
        let status = '';
        let remaining = 0;
        if (!p.complete) {
            const parts: string[] = [];
            let left = '';
            if (p.lives > 0) {
                parts.push(`حضرت ${p.attended} من ${p.lives}`);
                const need = Math.floor(p.lives / 2) + 1 - p.attended;
                if (need > 0) { left = steps(need, 'لقاء', 'لقاءان', 'لقاءات'); remaining += need; }
            } else {
                parts.push(`استمعت إلى ${p.listened} من ${p.modules}`);
                const need = Math.ceil(p.modules / 2) - p.listened;
                if (need > 0) { left = steps(need, 'حلقة', 'حلقتان', 'حلقات'); remaining += need; }
            }
            if (!p.noteSubmitted) { left = left ? `${left} وورقة القرار` : 'ورقة القرار'; remaining += 1; }
            if (left) parts.push(`تبقّى ${left}`);
            status = p.attended + p.listened === 0 && !p.noteSubmitted ? 'لم تبدأ بعد' : parts.join(' · ');
        }
        return { id: u.id, nameAr: u.nameAr, complete: p.complete, inPath: pathUnits.includes(u.id), status, remaining };
    });

    const completedInPath = units.filter((u) => u.inPath && u.complete).map((u) => u.id);
    const pct = Math.round((completedInPath.length / pathUnits.length) * 100);
    const next = units.filter((u) => u.inPath && !u.complete).sort((a, b) => a.remaining - b.remaining || a.id - b.id)[0] ?? null;

    const liveRefs = new Set(PROGRAM_EPISODES.filter((e) => e.type === 'live').map((e) => Number(e.ref)));
    const engaged = [...attended].filter((n) => liveRefs.has(n)).length + listened.size;

    const times = [
        ...(att.data ?? []).map((r) => r.attended_at),
        ...(lis.data ?? []).map((r) => r.listened_at),
        ...(nts.data ?? []).map((r) => r.updated_at),
    ].filter(Boolean).map((t) => new Date(t as string).getTime());

    const cohortBits = [attended.size > 0 ? FOUNDING_COHORT_AR : null, member.data ? CURRENT_COHORT.nameAr : null, path ? PATH_LABEL[path] : null].filter(Boolean);

    return {
        profileId,
        name: profile.full_name || 'عضو مرفأ',
        email: profile.email ?? null,
        memberNumber: profile.student_number ?? null,
        cohortLine: cohortBits.join(' · '),
        pathUnits,
        completedInPath,
        pct,
        engaged,
        totalEpisodes: PROGRAM_EPISODES.length,
        notes: noted.size,
        units,
        next,
        lastActivity: times.length ? new Date(Math.max(...times)) : null,
    };
}
