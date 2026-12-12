import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { SCHEDULE_DATA, formatDate, getMeetingNumberForFriday } from '@/app/components/marfa/scheduleData';
import { sendBatch } from '@/lib/resend-batch';
import { button, callout, card, emailShell, esc, h2, p } from '@/lib/email/layout';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function buildMultiTermHTML(
  terms: Array<{
    english_term: string;
    arabic_term: string;
    arabic_def: string;
    short_desc_ar?: string | null;
    example_ar?: string | null;
  }>,
  meetingNumber: number,
) {
  const meetingEntry = SCHEDULE_DATA[meetingNumber - 1];

  const termBlock = (term: (typeof terms)[number]) => card(`<div style="text-align:center;margin-bottom:10px;">
<div dir="ltr" style="font-size:22px;font-weight:900;color:#0a0f1e;line-height:1.3;">${esc(term.english_term)}</div>
<div style="font-size:20px;font-weight:800;color:#8a6d1f;line-height:1.5;">${esc(term.arabic_term)}</div></div>
${term.short_desc_ar ? p(esc(term.short_desc_ar)) : ''}
${p(`<b>📝 التعريف:</b> ${esc(term.arabic_def)}`)}
${term.example_ar ? p(`<b>💡 مثال من الواقع:</b> ${esc(term.example_ar)}`, { size: 15 }) : ''}`);
  const body = `${p(`استعداداً للقاء الجمعة القادمة عن <b>${esc(meetingEntry?.topic || '')}</b> — ${terms.length} مصطلحات أساسية لفهم حالة ${esc(meetingEntry?.case || '')} قبل الحضور.`)}
${terms.map(termBlock).join('')}
${meetingEntry ? callout(`<b>🔭 الجمعة القادمة — ${esc(meetingEntry.encounter)}</b><br>${esc(meetingEntry.case)} — ${esc(meetingEntry.topic)}`) : ''}
${button('https://www.marfa.sa/learn/glossary', 'تصفّح القاموس كاملاً ←')}`;
  return emailShell({
    title: '📖 مصطلحات الأسبوع',
    subtitle: 'تحضيرك للقاء الجمعة',
    preheader: terms.map((x) => x.arabic_term).join(' · '),
    body,
    footer: 'تصلك مصطلحات الأسبوع كل اثنين صباحاً',
  });
}

function buildTermOfWeekHTML(
  term: {
    english_term: string;
    arabic_term: string;
    english_def: string;
    arabic_def: string;
    short_desc_en?: string | null;
    short_desc_ar?: string | null;
    example_en?: string | null;
    example_ar?: string | null;
  },
  meetingNumber: number,
) {
  const meetingEntry = SCHEDULE_DATA[meetingNumber - 1];
  const hasShortDesc = term.short_desc_en || term.short_desc_ar;
  const hasExample = term.example_en || term.example_ar;

  const body = `<div style="text-align:center;margin:4px 0 14px;">
<div dir="ltr" style="font-size:26px;font-weight:900;color:#0a0f1e;line-height:1.3;">${esc(term.english_term)}</div>
<div style="font-size:22px;font-weight:800;color:#8a6d1f;line-height:1.5;">${esc(term.arabic_term)}</div></div>
${hasShortDesc ? card(`${p(esc(term.short_desc_ar || term.short_desc_en || ''))}${term.short_desc_en && term.short_desc_ar ? `<p dir="ltr" style="margin:0;font-size:14px;line-height:1.7;color:#64748b;text-align:left;">${esc(term.short_desc_en)}</p>` : ''}`) : ''}
${h2('📝 التعريف')}${p(esc(term.arabic_def))}
${hasExample ? `${h2('💡 مثال تطبيقي')}${p(esc(term.example_ar || term.example_en || ''))}${term.example_en && term.example_ar ? `<p dir="ltr" style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#64748b;text-align:left;">${esc(term.example_en)}</p>` : ''}` : ''}
${meetingEntry ? callout(`<b>🔭 الجمعة القادمة — ${esc(meetingEntry.encounter)}</b><br>${esc(meetingEntry.case)} — ${esc(meetingEntry.topic)}<br><span style="color:#64748b;font-size:14px;">هذا المصطلح سيساعدك في فهم حالة الجمعة القادمة</span>`) : ''}
${button('https://www.marfa.sa/learn/glossary', 'تصفّح القاموس كاملاً ←')}`;
  return emailShell({
    title: `📖 مصطلح الأسبوع: ${term.arabic_term}`,
    subtitle: 'تحضيرك للقاء الجمعة',
    preheader: `${term.english_term} — ${term.short_desc_ar || ''}`,
    body,
    footer: 'يصلك مصطلح الأسبوع كل اثنين صباحاً',
  });
}

function isCronAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  return request.headers.get('authorization') === `Bearer ${cronSecret}`;
}

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Monday guard ──
  if (new Date().getUTCDay() !== 1) {
    return NextResponse.json({ skipped: true, reason: 'Not Monday' });
  }

  try {
    const supabase = createServiceClient();

    // ── Calculate next Friday's meeting number ──
    const today = new Date();
    const daysUntilFriday = (5 - today.getDay() + 7) % 7 || 7; // if today is Friday, next Friday is 7 days
    const nextFriday = new Date(today);
    nextFriday.setDate(today.getDate() + daysUntilFriday);

    const nextMeetingNumber = getMeetingNumberForFriday(nextFriday);

    if (nextMeetingNumber === null || nextMeetingNumber < 1 || nextMeetingNumber > 14) {
      return NextResponse.json({ skipped: true, reason: 'No scheduled meeting' });
    }

    // ── Find all unsent featured terms for this meeting ──
    // eslint-disable-next-line prefer-const
    let { data: termRows, error: termErr } = await supabase
      .from('marfa_glossary_terms')
      .select('*')
      .eq('featured_meeting', nextMeetingNumber)
      .is('sent_at', null)
      .order('term_number', { ascending: true });

    if (termErr) {
      return NextResponse.json({ error: termErr.message }, { status: 500 });
    }

    // ── Auto-select from junction table if no terms manually tagged ──
    if (!termRows || termRows.length === 0) {
      // Query junction table for top-matching terms
      const { data: junctionRows } = await supabase
        .from('meeting_glossary_terms')
        .select('term_number, relevance_score')
        .eq('meeting_number', nextMeetingNumber)
        .order('relevance_score', { ascending: false })
        .limit(3);

      if (junctionRows && junctionRows.length > 0) {
        const termNumbers = junctionRows.map(j => j.term_number);

        // Fetch the actual term data
        const { data: matchedTerms } = await supabase
          .from('marfa_glossary_terms')
          .select('*')
          .in('term_number', termNumbers)
          .order('term_number', { ascending: true });

        if (matchedTerms && matchedTerms.length > 0) {
          // Tag them for this meeting
          for (const term of matchedTerms) {
            await supabase
              .from('marfa_glossary_terms')
              .update({ featured_meeting: nextMeetingNumber })
              .eq('term_number', term.term_number);
          }

          termRows = matchedTerms;
        }
      }
    }

    if (!termRows || termRows.length === 0) {
      return NextResponse.json({ skipped: true, reason: `No terms for meeting ${nextMeetingNumber}` });
    }

    // ── Fetch subscribers ──
    const { data: subscribers } = await supabase
      .from('meeting_subscribers')
      .select('email')
      .order('subscribed_at', { ascending: true });

    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({ message: 'No subscribers' });
    }

    // ── Build subject ──
    const termNames = termRows.map(t => t.arabic_term).join('، ');
    const singleTerm = termRows.length === 1;
    const subject = singleTerm
      ? `📖 مصطلح الأسبوع — ${termRows[0].arabic_term} | ${termRows[0].english_term}`
      : `📖 مصطلحات الأسبوع — ${termNames} | استعداداً للقاء ${nextMeetingNumber}`;

    // ── Send emails ──
    const resend = new Resend(process.env.RESEND_API_KEY);

    const emails = subscribers.map((sub) => ({
      from: 'Marfa Learn <noreply@marfa.sa>',
      to: sub.email,
      subject,
      html: singleTerm
        ? buildTermOfWeekHTML(termRows[0], nextMeetingNumber)
        : buildMultiTermHTML(termRows, nextMeetingNumber),
    }));

    const { sent, failed } = await sendBatch(resend, emails);

    // ── Mark all as sent ──
    const now = new Date().toISOString();
    for (const term of termRows) {
      await supabase
        .from('marfa_glossary_terms')
        .update({ sent_at: now })
        .eq('term_number', term.term_number);
    }

    return NextResponse.json({
      success: true,
      sent,
      failed,
      total: subscribers.length,
      meeting: nextMeetingNumber,
      terms: termRows.map(t => t.english_term),
    });
  } catch (err: unknown) {
    console.error('[glossary-term-of-week]', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
