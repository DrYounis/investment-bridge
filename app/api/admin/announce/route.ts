import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { createClient } from '@/lib/supabase/server';
import { button, card, emailShell, h2, p } from '@/lib/email/layout';
import { isSuperAdminEmail } from '@/lib/auth/adminEmails';

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isSuperAdminEmail(user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const supabaseService = createServiceClient();
  const { data: profiles, error } = await supabaseService
    .from('profiles')
    .select('id, full_name, email');

  if (error || !profiles || profiles.length === 0) {
    return NextResponse.json({ error: error?.message || 'No profiles found' }, { status: 500 });
  }

  const subject = '🦈 دليل الطالب الجديد — جلسة التفاوض (Shark Tank) | مرفأ';
  const resend = getResend();
  const results: { email: string; status: string }[] = [];

  for (const profile of profiles) {
    const name = profile.full_name || profile.email?.split('@')[0] || 'رائد أعمال';
    const email = profile.email;
    if (!email) continue;

    const html = buildAnnouncementHTML(name);

    try {
      await resend.emails.send({
        from: 'Marfa Advisory <noreply@marfa.sa>',
        to: email,
        subject,
        html,
      });
      results.push({ email, status: 'sent' });
    } catch (err) {
      console.error('[announce] failed to send to', email, err);
      results.push({ email, status: 'failed' });
    }
  }

  const sent = results.filter(r => r.status === 'sent').length;
  const failed = results.filter(r => r.status === 'failed').length;

  return NextResponse.json({ success: true, sent, failed, total: profiles.length });
}

function buildAnnouncementHTML(name: string) {
  return emailShell({
    title: '🦈 محتوى جديد في المجلس الاستشاري',
    subtitle: `${name}، أضفنا دليلاً دراسياً جديداً لجلسة التفاوض`,
    preheader: 'دليل نظريات التفاوض — Shark Tank',
    body: `${card(`${h2('📖 دليل نظريات التفاوض — Shark Tank')}${p('دليل دراسي شامل يغطي نظريات التفاوض التوزيعي والتكاملي، مع أمثلة عملية من بيئة العمل — طلب زيادة راتب، توزيع المشاريع بين الزملاء، والمزيد.')}`)}
${button('https://www.marfa.sa/meetings/majlis/6', '📄 افتح ملفات الجلسة ←')}`,
  });
}
