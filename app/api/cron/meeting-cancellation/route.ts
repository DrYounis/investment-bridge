import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { callout, emailShell, esc, p } from '@/lib/email/layout';
import { sendBatch } from '@/lib/resend-batch';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

function isCronAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get('authorization');
  if (authHeader === `Bearer ${cronSecret}`) return true;
  return false;
}

function buildCancellationHTML(email: string) {
  const name = email.split('@')[0];

  const body = `${p(`عزيزنا ${esc(name)}،`)}
${p('نحيطكم علماً بأن لقاء هذا الأسبوع حول <b>الذكاء الاصطناعي</b> — الذي كان مقرراً أن يقدّمه <b>المهندس أحمد يونس، الرئيس التنفيذي للتقنية في مرفأ</b> — قد تم تأجيله نظراً لعدم اكتمال العدد المتوقع من الحضور.')}
${callout('وسيُعقد اللقاء بإذن الله يوم <b style="color:#8a6d1f;">الجمعة 18 سبتمبر 2026</b>، وسنوافيكم بالتفاصيل النهائية قريباً.')}
${p('نعتذر عن أي إزعاج، ونتطلع للقائكم قريباً.')}`;
  return emailShell({
    title: '📅 تأجيل لقاء الذكاء الاصطناعي',
    subtitle: 'لقاءات دراسات الحالة',
    preheader: 'اللقاء مؤجّل إلى الجمعة 18 سبتمبر 2026',
    body,
    footer: '📍 <a href="https://maps.app.goo.gl/hH2bhED852UMbL6Y9" style="color:#64748b;">فندق هوليداي فيلا حائل</a> — بعد صلاة الجمعة من كل أسبوع',
  });
}

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = createServiceClient();

    // Fetch all meeting subscribers
    const { data: subscribers } = await supabase
      .from('meeting_subscribers')
      .select('email')
      .order('subscribed_at', { ascending: true });

    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({ message: 'No subscribers found' });
    }

    // Optional single-email test mode: ?email=op.younis@gmail.com
    const { searchParams } = new URL(request.url);
    const singleEmail = searchParams.get('email');
    const recipients = singleEmail
      ? subscribers.filter(s => s.email === singleEmail)
      : subscribers;

    if (recipients.length === 0) {
      return NextResponse.json({ message: `Email not found: ${singleEmail}` });
    }

    const resend = getResend();
    const subject = '📅 تأجيل لقاء الذكاء الاصطناعي إلى الجمعة 18 سبتمبر 2026';

    const emails = recipients.map((sub) => ({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: sub.email,
      subject,
      html: buildCancellationHTML(sub.email),
    }));

    const { failures } = await sendBatch(resend, emails);
    const failedByIndex = new Map(failures.map(f => [f.index, f.message]));
    const results: { email: string; status: string }[] = recipients.map((sub, i) => ({
      email: sub.email,
      status: failedByIndex.has(i) ? `فشل: ${failedByIndex.get(i)}` : 'تم الإرسال',
    }));

    const sent = results.filter(r => r.status === 'تم الإرسال').length;

    // Admin report
    await resend.emails.send({
      from: 'Marfa Meetings <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 تقرير إرسال — تأجيل لقاء الذكاء الاصطناعي (${sent}/${recipients.length})`,
      html: `<div style="font-family: sans-serif; padding: 20px;"><h2>تقرير إرسال إشعار التأجيل</h2><p>اللقاء: الذكاء الاصطناعي — تأجيل إلى الجمعة 18 سبتمبر 2026</p><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(() => {});

    return NextResponse.json({ success: true, sent, total: recipients.length, results });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
