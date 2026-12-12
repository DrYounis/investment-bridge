import { emailShell, esc, p } from '@/lib/email/layout';
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, getClientIP } from '@/lib/rate-limit';

function getResend(): Resend {
  return new Resend(process.env.RESEND_API_KEY);
}

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 3 OTP requests per 5 minutes per IP
    const ip = getClientIP(req);
    const limit = rateLimit(ip, { maxRequests: 3, windowMs: 5 * 60 * 1000 });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'طلبات كثيرة جداً. يرجى المحاولة لاحقاً.' },
        { status: 429 }
      );
    }

    const { email } = await req.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'البريد الإلكتروني مطلوب' }, { status: 400 });
    }

    // Validate Resend API key is configured
    if (!process.env.RESEND_API_KEY || String(process.env.RESEND_API_KEY).length < 20) {
      console.error('RESEND_API_KEY is not configured or is a placeholder');
      return NextResponse.json(
        { error: 'خدمة البريد غير مهيأة. يرجى التواصل مع الدعم الفني.' },
        { status: 500 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const supabase = createServiceClient();

    // Generate 6-digit code
    const code = String(Math.floor(100000 + Math.random() * 900000));

    // Store code with 10-minute expiry
    const { error: insertError } = await supabase
      .from('verification_codes')
      .insert({
        email: normalizedEmail,
        code,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      console.error('Failed to store verification code:', insertError);
      return NextResponse.json(
        { error: 'فشل في إرسال الرمز. يرجى المحاولة مرة أخرى.' },
        { status: 500 }
      );
    }

    // Send email via Resend
    const { error: resendError } = await getResend().emails.send({
      from: 'noreply@marfa.sa',
      to: normalizedEmail,
      subject: 'رمز التحقق - منصة مرفأ الاستثمارية',
      html: emailShell({
        title: '🔐 رمز التحقق',
        subtitle: 'مرحباً بك في مرفأ',
        preheader: `رمز التحقق: ${code} — صالح لمدة 10 دقائق`,
        body: `${p('رمز التحقق الخاص بك هو:')}
<div dir="ltr" style="text-align:center;margin:8px 0 14px;"><span style="display:inline-block;font-family:Cairo,'Courier New',monospace;font-size:36px;font-weight:900;letter-spacing:8px;color:#0a0f1e;background:#faf8f2;border:2px solid #c9a84c;border-radius:12px;padding:12px 18px;">${esc(code)}</span></div>
${p('صالح لمدة 10 دقائق.', { muted: true, size: 14 })}
${p('إذا لم تطلب هذا الرمز، يرجى تجاهل هذا البريد.', { muted: true, size: 14 })}`,
      }),
    });

    if (resendError) {
      console.error('Resend email send failed:', resendError);
      return NextResponse.json(
        { error: 'فشل في إرسال البريد الإلكتروني. يرجى المحاولة مرة أخرى.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('send-otp error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع' },
      { status: 500 }
    );
  }
}
