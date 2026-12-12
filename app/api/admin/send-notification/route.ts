import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { button, callout, card, emailShell, esc, h2, p, rows } from '@/lib/email/layout';
import { isSuperAdminEmail } from '@/lib/auth/adminEmails';

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

const MEETING_DETAILS = {
  number: 3,
  date: 'الجمعة 3 يوليو 2026',
  time: 'بعد صلاة الجمعة',
  location: 'فندق هوليداي فيلا حائل',
  topic: 'المالية',
  case: 'حالة "WeWork" (الفشل المالي)',
  challenge: 'كيف تحولت شركة بمليارات الدولارات إلى الإفلاس؟ فهم الفرق بين "النمو" و"الربحية".',
};

function buildEmailHTML(name: string, isWelcome: boolean) {
  const MAP = 'https://maps.app.goo.gl/hH2bhED852UMbL6Y9';
  const welcome = isWelcome
    ? card(`${h2('🕌 أهلاً بك في مجتمع مرفأ')}${p(`${esc(name || 'ضيفنا الكريم')}، يسرّنا انضمامك إلى نخبة من رواد الأعمال والمستثمرين. لقاءاتنا الأسبوعية تجمع بين دراسة الحالة والتحليل العملي — نتعلم معاً ونبني جسور الاستثمار.`)}`)
    : '';
  const body = `${welcome}
${h2(`📅 دعوة لحضور اللقاء ${MEETING_DETAILS.number}`)}
${rows([
    ['📅 التاريخ', `<b>${esc(MEETING_DETAILS.date)}</b>`],
    ['🕐 الوقت', `<b>${esc(MEETING_DETAILS.time)}</b>`],
    ['📍 المكان', `<a href="${MAP}" style="color:#0a0f1e;font-weight:700;">${esc(MEETING_DETAILS.location)}</a>`],
    ['📚 الموضوع', `<b style="color:#8a6d1f;">${esc(MEETING_DETAILS.topic)}</b>`],
    ['🏢 الحالة', esc(MEETING_DETAILS.case)],
    ['🎯 التحدي', `<span style="color:#64748b;">${esc(MEETING_DETAILS.challenge)}</span>`],
  ])}
${button('https://www.marfa.sa/meetings', '📄 تصفّح ملف اللقاء')}
${callout('<b>🧠 منهجية اللقاء (90 دقيقة)</b><br>عرض الحالة 15 د · العصف الذهني 30 د · المحاكاة 30 د · الخلاصة 15 د')}`;
  return emailShell({
    title: `دعوة اللقاء ${MEETING_DETAILS.number}`,
    subtitle: 'لقاءات دراسات الحالة — حيث تَرسو الطموحات',
    preheader: `${MEETING_DETAILS.date} · ${MEETING_DETAILS.case}`,
    body,
    footer: `📍 <a href="${MAP}" style="color:#64748b;">فندق هوليداي فيلا حائل</a> — بعد صلاة الجمعة من كل أسبوع`,
  });
}

export async function POST(request: Request) {
  try {
    // Auth check — session
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const isAuthorized = Boolean(user?.email && isSuperAdminEmail(user.email));

    if (!isAuthorized) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 403 });
    }

    const body = await request.json();
    const { emails } = body as { emails: string[] };

    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return NextResponse.json({ error: 'قائمة البريد الإلكتروني فارغة' }, { status: 400 });
    }

    const resend = getResend();
    const results: { email: string; status: string; error?: string }[] = [];

    for (const email of emails) {
      const isFirstTime = true; // Can be refined with a subscribers table

      try {
        const { error } = await resend.emails.send({
          from: 'Marfa Meetings <noreply@marfa.sa>',
          to: email,
          subject: `دعوة لحضور لقاء مرفأ — ${MEETING_DETAILS.date} | ${MEETING_DETAILS.case}`,
          html: buildEmailHTML(email.split('@')[0], isFirstTime),
        });

        if (error) {
          results.push({ email, status: 'فشل', error: error.message });
        } else {
          results.push({ email, status: 'تم الإرسال' });
        }
      } catch (err: unknown) {
        results.push({ email, status: 'فشل', error: err instanceof Error ? err.message : String(err) });
      }
      // Rate limit: Resend allows 2/sec — wait 600ms between sends
      await new Promise(r => setTimeout(r, 600));
    }

    // Also send a copy to the super admin
    await resend.emails.send({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 تأكيد إرسال — لقاء ${MEETING_DETAILS.number} — تم الإرسال إلى ${emails.length} بريد`,
      html: `<div style="font-family: sans-serif; padding: 20px;"><h2>تم إرسال الإشعار</h2><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(() => {});

    return NextResponse.json({ success: true, results });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
