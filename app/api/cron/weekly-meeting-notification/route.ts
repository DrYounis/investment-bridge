import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { getLatestArticlesForEmail } from '@/lib/supabase/financial-news';
import { SCHEDULE_DATA, getMeetingNumberForFriday } from '@/app/components/marfa/scheduleData';
import { sendBatch } from '@/lib/resend-batch';
import { button, card, emailShell, esc, h2, linkItem, p, rows } from '@/lib/email/layout';

export const maxDuration = 60;

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

export function getUpcomingFriday(): { dateStr: string; meetingNumber: number; case: string; topic: string; challenge: string } {
  const now = new Date();
  const months = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const friday = new Date(now);
  const daysUntilFriday = (5 - friday.getDay() + 7) % 7;
  friday.setDate(friday.getDate() + daysUntilFriday);

  // Skip gap Fridays (postponed / AI weeks) and find the next regular meeting.
  for (let i = 0; i < 12; i++) {
    const n = getMeetingNumberForFriday(friday);
    if (n !== null && n >= 1 && n <= SCHEDULE_DATA.length) {
      const dateStr = `الجمعة ${friday.getDate()} ${months[friday.getMonth()]} ${friday.getFullYear()}`;
      const entry = SCHEDULE_DATA[n - 1];
      return { dateStr, meetingNumber: n, case: entry.case, topic: entry.topic, challenge: entry.challenge };
    }
    friday.setDate(friday.getDate() + 7); // next Friday
  }

  // Fallback (no regular meeting in the next 12 weeks)
  const dateStr = `الجمعة ${friday.getDate()} ${months[friday.getMonth()]} ${friday.getFullYear()}`;
  const entry = SCHEDULE_DATA[0];
  return { dateStr, meetingNumber: 1, case: entry.case, topic: entry.topic, challenge: entry.challenge };
}

export function buildEmailHTML(email: string, name: string, isWelcome: boolean, meeting: ReturnType<typeof getUpcomingFriday>, articles: { slug: string; title: string; summary: string; article_date: string }[] = []) {
  const MAP = 'https://maps.app.goo.gl/hH2bhED852UMbL6Y9';
  const welcome = isWelcome
    ? card(`${h2('🕌 أهلاً بك في مجتمع مرفأ')}${p(`${esc(name)}، يسرّنا انضمامك إلى نخبة من رواد الأعمال والمستثمرين. لقاءاتنا الأسبوعية تجمع بين دراسة الحالة والتحليل العملي — نتعلم معاً ونبني جسور الاستثمار.`)}`)
    : '';
  const news = articles.length
    ? `${h2('📰 أهم الأخبار المالية هذا الأسبوع')}${p('تحليلات السوق السعودي من مرفأ', { muted: true, size: 14 })}${articles
        .map((a, i) => linkItem(`https://www.marfa.sa/financial-news/${encodeURIComponent(a.slug)}`, `${i + 1}. ${esc(a.title)}`, `${esc(a.summary)}…${a.article_date ? ` · ${esc(a.article_date)}` : ''}`))
        .join('')}${button('https://www.marfa.sa/financial-news', 'جميع الأخبار المالية ←', { dark: true })}`
    : '';
  const body = `${welcome}
${h2(`📅 دعوة لحضور اللقاء ${meeting.meetingNumber}`)}
${rows([
    ['📅 التاريخ', `<b>${esc(meeting.dateStr)}</b>`],
    ['🕐 الوقت', '<b>بعد صلاة الجمعة</b>'],
    ['📍 المكان', `<a href="${MAP}" style="color:#0a0f1e;font-weight:700;">فندق هوليداي فيلا حائل</a>`],
    ['📚 الموضوع', `<b style="color:#8a6d1f;">${esc(meeting.topic)}</b>`],
    ['🏢 الحالة', esc(meeting.case)],
    ['🎯 التحدي', `<span style="color:#64748b;">${esc(meeting.challenge)}</span>`],
  ])}
${button('https://www.marfa.sa/meetings', '📄 تصفّح ملف اللقاء')}
${news}`;
  return emailShell({
    title: `دعوة اللقاء ${meeting.meetingNumber}: ${meeting.topic}`,
    subtitle: 'لقاءات دراسات الحالة — حيث تَرسو الطموحات',
    preheader: `${meeting.dateStr} · ${meeting.case}`,
    body,
    footer: `📍 <a href="${MAP}" style="color:#64748b;">فندق هوليداي فيلا حائل</a> — بعد صلاة الجمعة من كل أسبوع`,
  });
}

function isCronAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get('authorization');
  if (authHeader === `Bearer ${cronSecret}`) return true;
  return false;
}

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Guard: only run on Sunday (Vercel can trigger on deploy)
  if (new Date().getUTCDay() !== 0) {
    return NextResponse.json({ skipped: true, reason: 'Not Sunday' });
  }

  try {
    const supabase = createServiceClient();
    const meeting = getUpcomingFriday();

    // Fetch latest news with graceful degradation
    let articles: Awaited<ReturnType<typeof getLatestArticlesForEmail>> = [];
    try { articles = await getLatestArticlesForEmail(10); } catch { articles = []; }

    const { searchParams } = new URL(request.url);
    const singleEmail = searchParams.get('email');
    const isWelcome = searchParams.get('welcome') === '1';

    // Fetch all subscribers
    const { data: subscribers } = await supabase
      .from('meeting_subscribers')
      .select('email, name')
      .order('subscribed_at', { ascending: true });

    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({ message: 'No subscribers found' });
    }

    // If single email param provided, filter to just that one
    const recipients = singleEmail
      ? subscribers.filter(s => s.email === singleEmail)
      : subscribers;

    if (recipients.length === 0) {
      return NextResponse.json({ message: `Email not found: ${singleEmail}` });
    }

    const resend = getResend();

    const emails = recipients.map((sub) => ({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: sub.email,
      subject: `🔔 تذكير: لقاء مرفأ ${meeting.meetingNumber} — ${meeting.dateStr} | ${meeting.case}${articles.length > 0 ? ` + ${articles.length} أخبار مالية 📰` : ''}`,
      html: buildEmailHTML(sub.email, sub.name || sub.email.split('@')[0], isWelcome, meeting, articles),
    }));

    const { failures } = await sendBatch(resend, emails);
    const failedByIndex = new Map(failures.map(f => [f.index, f.message]));
    const results: { email: string; status: string }[] = recipients.map((sub, i) => ({
      email: sub.email,
      status: failedByIndex.has(i) ? `فشل: ${failedByIndex.get(i)}` : 'تم الإرسال',
    }));

    // Notify super admin
    const sent = results.filter(r => r.status === 'تم الإرسال').length;
    await resend.emails.send({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 التقرير الأسبوعي — تم إرسال ${sent}/${recipients.length} إشعار للقاء ${meeting.meetingNumber}`,
      html: `<div style="font-family: sans-serif; padding: 20px;"><h2>تقرير الإرسال الأسبوعي</h2><p>اللقاء: ${meeting.meetingNumber} — ${meeting.dateStr}</p><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(() => {});

    return NextResponse.json({ success: true, sent, total: recipients.length, results });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
