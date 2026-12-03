import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { sendBatch } from '@/lib/resend-batch';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TEMP_TOKEN = 'marfa-one-shot-dec2026-9f3k2m8q';
const NEW_SUBSCRIBER = {
  email: 'drmuhamadelsheikh@gmail.com',
  name: 'دكتور محمد الشيخ',
};

const MEETING = {
  number: 21,
  date: 'الجمعة 4 ديسمبر 2026',
  time: 'بعد صلاة الجمعة',
  location: 'أونلاين — عن بُعد',
  topic: 'التكامل الرأسي',
  case: 'حالة "المراعي" (تداول: 2280)',
  challenge: 'من مزرعة ألبان محلية إلى أكبر شركة أغذية متكاملة رأسياً في الخليج — لماذا يصعب تقليد هذا النموذج؟',
};

const ONLINE_NOTE = `
    <div style="border: 2px solid #c9a84c; border-radius: 16px; padding: 24px; background: #fffaf0; margin-top: 24px; text-align: center;">
      <h3 style="color: #0a0f1e; font-size: 16px; margin: 0 0 12px 0;">📢 تنبيه مهم بخصوص لقاء هذا الأسبوع</h3>
      <p style="color: #4a5b78; line-height: 1.9; font-size: 15px; margin: 0;">
        سيكون لقاء هذا الأسبوع <strong style="color: #c9a84c;">عن بُعد (أونلاين)</strong>.
        <br/>من يرغب بالحضور الحضوري في <strong style="color: #0a0f1e;">المدينة المنورة</strong>، يُرجى التواصل مع <strong style="color: #0a0f1e;">المهندس أحمد يونس — الرئيس التنفيذي لمرفأ</strong> لتسهيل الترتيب.
      </p>
    </div>`;

function header() {
  return `
  <div style="background: linear-gradient(135deg, #0a0f1e, #0d1628); padding: 32px 24px; text-align: center;">
    <h1 style="color: #c9a84c; font-size: 24px; margin: 0 0 8px 0;">⚓ مرفأ — لقاءات دراسات الحالة</h1>
    <p style="color: #a0aec0; font-size: 13px; margin: 0;">حيث تَرسو الطموحات</p>
  </div>`;
}

function footer() {
  return `
    <div style="margin-top: 24px; text-align: center;">
      <a href="https://www.marfa.sa/meetings" style="display: inline-block; background: #c9a84c; color: #0a0f1e; padding: 14px 32px; border-radius: 50px; text-decoration: none; font-weight: bold; font-size: 15px;">📄 تصفح ملف PDF للقاء</a>
    </div>
    <div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid #c9a84c44; text-align: center;">
      <p style="color: #64748b; font-size: 11px; margin: 0;">www.marfa.sa &nbsp;|&nbsp; منصة مرفأ الاستثمارية &nbsp;|&nbsp; حائل 🇸🇦</p>
    </div>`;
}

function meetingCard() {
  return `
    <div style="border: 2px solid #c9a84c; border-radius: 16px; padding: 24px; background: #faf8f2;">
      <h2 style="color: #0a0f1e; font-size: 18px; margin: 0 0 16px 0; text-align: center;">📅 دعوة لحضور اللقاء ${MEETING.number}</h2>
      <table style="width: 100%; border-collapse: collapse;">
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b; width: 100px;">📅 التاريخ</td><td style="padding: 10px 12px; color: #0a0f1e; font-weight: bold;">${MEETING.date}</td></tr>
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b;">🕐 الوقت</td><td style="padding: 10px 12px; color: #0a0f1e; font-weight: bold;">${MEETING.time}</td></tr>
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b;">📍 المكان</td><td style="padding: 10px 12px; color: #0a0f1e; font-weight: bold;">${MEETING.location}</td></tr>
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b;">📚 الموضوع</td><td style="padding: 10px 12px; color: #c9a84c; font-weight: bold;">${MEETING.topic}</td></tr>
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b;">🏢 دراسة الحالة</td><td style="padding: 10px 12px; color: #0a0f1e;">${MEETING.case}</td></tr>
        <tr><td style="padding: 10px 12px; font-weight: bold; color: #64748b; vertical-align: top;">🎯 التحدي</td><td style="padding: 10px 12px; color: #64748b; line-height: 1.7;">${MEETING.challenge}</td></tr>
      </table>
    </div>`;
}

function buildWelcomeHTML() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8"></head>
<body style="font-family: 'Tajawal', 'Cairo', sans-serif; direction: rtl; background: #faf8f2; padding: 30px; margin: 0;">
<div style="max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #c9a84c33; border-radius: 24px; overflow: hidden; box-shadow: 0 8px 30px rgba(10,15,30,0.06);">
  ${header()}
  <div style="padding: 32px 24px;">
    <div style="background: linear-gradient(135deg, #0a0f1e, #1a2540); padding: 30px; border-radius: 16px; margin-bottom: 24px; text-align: center;">
      <h2 style="color: #c9a84c; margin: 0 0 12px 0; font-size: 22px;">🕌 أهلاً بك في مجتمع مرفأ الاستثماري</h2>
      <p style="color: #a0aec0; line-height: 1.8; font-size: 15px; margin: 0;">
        ${NEW_SUBSCRIBER.name}، يسرّنا انضمامك إلى نخبة من رواد الأعمال والمستثمرين في منصة مرفأ.
        <br/>لقاءاتنا الأسبوعية تجمع بين دراسة الحالة والتحليل العملي — نتعلم معاً ونبني جسور الاستثمار.
      </p>
    </div>
    ${meetingCard()}
    ${ONLINE_NOTE}
    ${footer()}
  </div>
</div>
</body></html>`;
}

function buildUpdateHTML(name: string) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8"></head>
<body style="font-family: 'Tajawal', 'Cairo', sans-serif; direction: rtl; background: #faf8f2; padding: 30px; margin: 0;">
<div style="max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #c9a84c33; border-radius: 24px; overflow: hidden; box-shadow: 0 8px 30px rgba(10,15,30,0.06);">
  ${header()}
  <div style="padding: 32px 24px;">
    <p style="color: #4a5b78; line-height: 1.9; font-size: 15px; margin: 0 0 24px 0; text-align: center;">
      عزيزنا ${name}،
    </p>
    ${meetingCard()}
    ${ONLINE_NOTE}
    ${footer()}
  </div>
</div>
</body></html>`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('token') !== TEMP_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = createServiceClient();
    const resend = new Resend(process.env.RESEND_API_KEY);

    const { data: subscribers, error: fetchErr } = await supabase
      .from('meeting_subscribers')
      .select('email, name')
      .order('subscribed_at', { ascending: true });

    if (fetchErr || !subscribers || subscribers.length === 0) {
      return NextResponse.json({ error: fetchErr?.message || 'No subscribers' }, { status: 500 });
    }

    const newEmailLower = NEW_SUBSCRIBER.email;

    // Broadcast recipients: everyone except the new subscriber (they get a welcome email instead).
    const broadcastRecipients = subscribers.filter(s => s.email.trim().toLowerCase() !== newEmailLower);

    const emails = [
      {
        from: 'Marfa Meetings <noreply@marfa.sa>',
        to: NEW_SUBSCRIBER.email,
        subject: `🕌 أهلاً بك في مرفأ — لقاء الجمعة القادم: ${MEETING.case}`,
        html: buildWelcomeHTML(),
      },
      ...broadcastRecipients.map(sub => ({
        from: 'Marfa Meetings <noreply@marfa.sa>',
        to: sub.email,
        subject: `🔔 تنبيه: لقاء هذا الأسبوع عن بُعد (أونلاين) — ${MEETING.date}`,
        html: buildUpdateHTML(sub.name || sub.email.split('@')[0]),
      })),
    ];

    const { sent, failed, failures } = await sendBatch(resend, emails);
    const failedByIndex = new Map(failures.map(f => [f.index, f.message]));
    const results = emails.map((e, i) => ({
      email: e.to,
      status: failedByIndex.has(i) ? `فشل: ${failedByIndex.get(i)}` : 'تم الإرسال',
    }));

    await resend.emails.send({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 تقرير إرسال — لقاء ${MEETING.number} (${sent}/${emails.length})`,
      html: `<div style="font-family: sans-serif; padding: 20px;"><h2>تقرير الإرسال</h2><p>اللقاء: ${MEETING.number} — ${MEETING.date}</p><p>أُرسل ${sent} من ${emails.length} (فشل ${failed}).</p><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(() => {});

    return NextResponse.json({ success: true, sent, failed, total: emails.length, results });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
