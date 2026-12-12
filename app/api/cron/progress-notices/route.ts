// Daily safety sweep for «رسالة إنجاز» notices: catches milestones the instant triggers missed
// and sends the gentle reminder to members idle for 3+ weeks with a unit nearly complete.

import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { checkAndNotify } from '@/lib/progress/notify';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const db = createServiceClient();
    // Anyone with any activity: attendance, listens or decision notes.
    const [a, l, n] = await Promise.all([
        db.from('majlis_attendance').select('profile_id'),
        db.from('episode_listens').select('profile_id'),
        db.from('unit_decision_notes').select('profile_id'),
    ]);
    if (l.error || n.error) return NextResponse.json({ skipped: 'cohort tables missing' });
    const ids = [...new Set([...(a.data ?? []), ...(l.data ?? []), ...(n.data ?? [])].map((r) => r.profile_id as string))];
    const results: Record<string, number> = {};
    for (const id of ids) {
        const r = await checkAndNotify(id, { allowNudge: true }).catch(() => 'error');
        const key = r.split(':')[0];
        results[key] = (results[key] ?? 0) + 1;
        if (r === 'not-ready') break;
    }
    return NextResponse.json({ members: ids.length, results });
}
