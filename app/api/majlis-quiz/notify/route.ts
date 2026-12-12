import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@/lib/supabase/server';
import { button, card, emailShell, esc } from '@/lib/email/layout';
import { SUPER_ADMIN_EMAILS } from '@/lib/auth/adminEmails';

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { meetingNumber?: unknown; displayName?: unknown; answer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { meetingNumber, displayName, answer } = body;
  if (typeof meetingNumber !== 'number' || !displayName || !answer) {
    return NextResponse.json({ error: 'Missing meetingNumber, displayName, or answer' }, { status: 400 });
  }

  // ── Build notification recipients ──
  const advisorEmail = 'remy.arbaoui@gmail.com';
  const recipients = [advisorEmail, ...SUPER_ADMIN_EMAILS];

  const subject = `📝 إجابة جديدة في المجلس الاستشاري — ${displayName} | اللقاء ${meetingNumber}`;

  const html = emailShell({
    title: '📝 إجابة جديدة في المجلس الاستشاري',
    subtitle: `${displayName} — اللقاء ${meetingNumber}`,
    preheader: String(answer).slice(0, 90),
    body: `${card(`<div class="m-text" style="font-size:16px;line-height:1.85;white-space:pre-wrap;">${esc(answer)}</div>`)}
${button(`https://www.marfa.sa/meetings/majlis/${meetingNumber}`, 'تقييم الإجابة في المجلس ←')}`,
  });

  try {
    const resend = getResend();

    for (const to of recipients) {
      try {
        await resend.emails.send({
          from: 'Marfa Advisory <noreply@marfa.sa>',
          to,
          subject,
          html,
        });
      } catch (err) {
        console.error('[majlis-quiz-notify] failed to send to', to, err);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[majlis-quiz-notify]', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 });
  }
}
