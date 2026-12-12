import 'server-only';
import crypto from 'crypto';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { computeProgress, type MemberProgress } from './compute';
import { renderLetterPdf } from './pdf';
import { SITE_URL } from './letterConfig';

const MILESTONES = [25, 50, 75, 100] as const;
const NUDGE_AFTER_DAYS = 21;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function unsubSecret(): string {
    return process.env.INTERNAL_API_SECRET || process.env.CRON_SECRET || '';
}
export function unsubscribeToken(profileId: string): string {
    return crypto.createHmac('sha256', unsubSecret()).update(`progress-optout:${profileId}`).digest('hex').slice(0, 32);
}
export function validUnsubscribe(profileId: string, token: string): boolean {
    if (!unsubSecret() || !/^[0-9a-f]{32}$/.test(token)) return false;
    return crypto.timingSafeEqual(Buffer.from(unsubscribeToken(profileId)), Buffer.from(token));
}

type Kind = 'complete' | 'milestone' | 'unit' | 'nudge' | 'manual';

function subjectFor(kind: Kind, p: MemberProgress, unitName?: string): string {
    switch (kind) {
        case 'complete': return '🎓 أكملت مسارك في مرفأ — مبارك!';
        case 'milestone': return `🎉 بلغت ${p.pct}% من مسارك في مرفأ`;
        case 'unit': return `🎉 أكملت وحدة «${unitName}»`;
        case 'nudge': return p.next ? `خطوة واحدة قريبة: «${p.next.nameAr}»` : 'نشتاق لك في مرفأ';
        default: return `رسالة إنجازك في مرفأ — ${p.pct}%`;
    }
}

function emailHtml(kind: Kind, p: MemberProgress, unitName: string | undefined, attached: boolean): string {
    const lead =
        kind === 'complete' ? 'أكملت مسارك كاملاً. هذا إنجاز يستحق الاحتفاء، وإفادة الإتمام جاهزة في جوازك.' :
        kind === 'unit' ? `أكملت وحدة «${esc(unitName ?? '')}». حضرت حالاتها وكتبت قرارك فيها بنفسك.` :
        kind === 'milestone' ? `بلغت ${p.pct}% من مسارك. كل وحدة أكملتها كانت قرارات حقيقية كتبتها بنفسك.` :
        kind === 'nudge' ? 'مرّت أسابيع منذ آخر حالة لك، وما زالت خطوتك التالية قريبة.' :
        `هذه رسالة إنجازك الحالية: ${p.pct}% من مسارك.`;
    const next = p.next ? `<p style="background:#faf8f2;border-right:3px solid #c9a84c;padding:8px 12px"><b>خطوتك التالية:</b> «${esc(p.next.nameAr)}» — ${esc(p.next.status)}.</p>` : '';
    const notice = kind === 'complete' ? `<p><a href="${SITE_URL}/meetings/passport/notice" style="color:#8a6d1f;font-weight:bold">إفادة الإتمام ←</a></p>` : '';
    const unsub = `${SITE_URL}/api/progress/unsubscribe?u=${p.profileId}&t=${unsubscribeToken(p.profileId)}`;
    return `<div dir="rtl" style="font-family:Cairo,sans-serif;color:#0a0f1e;max-width:560px;margin:auto;line-height:1.8">
<p style="color:#8a6d1f;font-weight:bold">بيت الحكمة — مرفأ</p>
<h2 style="margin:0 0 8px">${esc(p.name)}، مبارك ما أنجزت</h2>
<p>${lead}</p>
<p style="font-size:28px;font-weight:900;color:#c9a84c;margin:4px 0">${p.pct}%</p>
<p style="color:#64748b;margin-top:0">${p.completedInPath.length} من ${p.pathUnits.length} وحدات مكتملة · ${p.engaged} من ${p.totalEpisodes} حالة · ${p.notes} أوراق قرار</p>
${next}${notice}
<p>${attached ? 'أرفقنا لك «رسالة الإنجاز» موقّعة.' : ''} <a href="${SITE_URL}/meetings/passport/letter" style="color:#8a6d1f;font-weight:bold">افتح رسالة إنجازك ←</a></p>
<p>مع التقدير،<br>د. محمد يونس · م. أحمد يونس</p>
<p style="font-size:12px;color:#64748b;border-top:1px solid #e3d9b8;padding-top:8px">مرفأ مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة. <a href="${unsub}" style="color:#64748b">إيقاف رسائل التشجيع</a></p>
</div>`;
}

async function send(kind: Kind, p: MemberProgress, unitName?: string): Promise<boolean> {
    if (!process.env.RESEND_API_KEY || !p.email) return false;
    const issuedAt = new Date();
    const pdf = await renderLetterPdf(p, issuedAt);
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: 'مرفأ <noreply@marfa.sa>',
        to: [p.email],
        subject: subjectFor(kind, p, unitName),
        html: emailHtml(kind, p, unitName, !!pdf),
        attachments: pdf ? [{ filename: 'marfa-progress-letter.pdf', content: pdf }] : undefined,
    });
    if (error) console.error('[Progress] email failed', error.message);
    return !error;
}

/**
 * Check a member's progress and send at most one celebration email for anything new:
 * newly completed units and milestones (25/50/75/100%). Each event is claimed in
 * progress_notices first, so concurrent triggers never send twice.
 */
export async function checkAndNotify(profileId: string, opts: { allowNudge?: boolean } = {}): Promise<string> {
    const db = createServiceClient();
    const p = await computeProgress(profileId);
    if (!p) return 'no-profile';

    const { data: optout, error: optErr } = await db.from('progress_email_optouts').select('profile_id').eq('profile_id', profileId).maybeSingle();
    if (optErr) return 'not-ready'; // migration not run yet
    const { data: sent } = await db.from('progress_notices').select('event').eq('profile_id', profileId);
    const had = new Set((sent ?? []).map((r) => r.event as string));

    const events: string[] = [];
    for (const id of p.completedInPath) if (!had.has(`unit-${id}`)) events.push(`unit-${id}`);
    for (const m of MILESTONES) if (p.pct >= m && !had.has(`pct-${m}`)) events.push(`pct-${m}`);

    let kind: Kind | null = null;
    let unitName: string | undefined;
    if (events.length) {
        if (events.includes('pct-100')) kind = 'complete';
        else if (events.some((e) => e.startsWith('pct-'))) kind = 'milestone';
        else {
            kind = 'unit';
            unitName = p.units.find((u) => `unit-${u.id}` === events[events.length - 1])?.nameAr;
        }
    } else if (opts.allowNudge && p.next && p.pct < 100 && p.lastActivity) {
        const idle = (Date.now() - p.lastActivity.getTime()) / 86_400_000;
        const month = new Date().toISOString().slice(0, 7);
        const nearlyDone = p.next.remaining <= 2;
        if (idle >= NUDGE_AFTER_DAYS && nearlyDone && !had.has(`nudge-${month}`)) {
            events.push(`nudge-${month}`);
            kind = 'nudge';
        }
    }
    if (!kind) return 'nothing-new';

    const { data: claimed } = await db.from('progress_notices')
        .upsert(events.map((event) => ({ profile_id: profileId, event })), { onConflict: 'profile_id,event', ignoreDuplicates: true })
        .select('event');
    if (!claimed?.length) return 'already';
    if (optout) return 'opted-out';

    const ok = await send(kind, p, unitName);
    if (ok) await db.from('progress_notices').update({ emailed: true }).eq('profile_id', profileId).in('event', claimed.map((c) => c.event));
    return ok ? `sent:${kind}` : 'send-failed';
}

/** Admin: send the current letter now, regardless of milestones. Respects the member's opt-out. */
export async function sendProgressNow(profileId: string): Promise<string> {
    const p = await computeProgress(profileId);
    if (!p) return 'no-profile';
    const { data: optout } = await createServiceClient().from('progress_email_optouts').select('profile_id').eq('profile_id', profileId).maybeSingle();
    if (optout) return 'opted-out';
    const ok = await send('manual', p);
    if (ok) {
        await createServiceClient().from('progress_notices')
            .insert({ profile_id: profileId, event: `manual-${Date.now()}`, emailed: true });
    }
    return ok ? 'sent' : 'send-failed';
}
