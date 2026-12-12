import { button, emailShell, linkItem, p } from '@/lib/email/layout';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, getClientIP } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 5 verification attempts per 15 minutes per IP
    const ip = getClientIP(req);
    const limit = rateLimit(ip, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مرة أخرى.' },
        { status: 429 }
      );
    }

    const { email, code, full_name, user_type, phone, commercial_register } = await req.json();

    if (!email || !code) {
      return NextResponse.json(
        { error: 'البريد الإلكتروني ورمز التحقق مطلوبان' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Verify the code
    const { data: codes, error: codeError } = await supabase
      .from('verification_codes')
      .select('*')
      .eq('email', normalizedEmail)
      .eq('code', code)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1);

    if (codeError || !codes || codes.length === 0) {
      return NextResponse.json(
        { error: 'رمز التحقق غير صحيح أو منتهي الصلاحية' },
        { status: 400 }
      );
    }

    // 2. Mark code as used
    await supabase
      .from('verification_codes')
      .update({ used: true })
      .eq('id', codes[0].id);

    // 3. Check if user exists via profiles table (efficient indexed lookup)
    let userId: string;
    let isNewUser = false;

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      userId = existingProfile.id;
    } else {
      // Create new passwordless user
      const tempPassword = crypto.randomUUID() + crypto.randomUUID();
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        email: normalizedEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: full_name || '',
          user_type: user_type || 'entrepreneur',
          role: user_type || 'entrepreneur',
          phone: phone || '',
          ...(commercial_register ? { commercial_register } : {}),
        },
      });

      if (createError || !newUser.user) {
        console.error('Failed to create user:', createError);
        return NextResponse.json(
          { error: 'فشل في إنشاء الحساب' },
          { status: 500 }
        );
      }

      userId = newUser.user.id;
      isNewUser = true;
    }

    // 4. Set password to a known value so we can sign in
    const sessionPassword = crypto.randomUUID();
    await supabase.auth.admin.updateUserById(userId, { password: sessionPassword });

    // 5. Sign in to get a session
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: sessionPassword,
    });

    if (signInError || !signInData.session) {
      console.error('Failed to create session:', signInError);
      return NextResponse.json(
        { error: 'فشل في إنشاء الجلسة' },
        { status: 500 }
      );
    }

    // 6. Auto-subscribe + send welcome notification (fire-and-forget — don't delay OTP)
    Promise.resolve(
      supabase
        .from('meeting_subscribers')
        .upsert({ email: normalizedEmail, source: 'login', last_login_at: new Date().toISOString() }, { onConflict: 'email' })
        .select()
        .maybeSingle()
    ).then(() => {
      // After subscribing, trigger notification for this email (fire-and-forget)
      const cronToken = process.env.CRON_SECRET ? `&token=${encodeURIComponent(process.env.CRON_SECRET)}` : '';
      fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.marfa.sa'}/api/cron/weekly-meeting-notification?email=${encodeURIComponent(normalizedEmail)}&welcome=1${cronToken}`)
        .catch(() => {});
    }).catch(() => {}); // silent fail — don't block auth

    // Fire-and-forget welcome email via Resend
    if (isNewUser) {
      Promise.resolve().then(async () => {
        try {
          const { Resend } = await import('resend');
          const resend = new Resend(process.env.RESEND_API_KEY);
          await resend.emails.send({
            from: 'مرفأ <noreply@marfa.sa>',
            to: normalizedEmail,
            subject: '🚀 مرحباً بك في مرفأ — حيث تَرسو الطموحات',
            html: emailShell({
              title: '🚀 مرحباً بك في مرفأ',
              subtitle: 'حيث تَرسو الطموحات',
              preheader: 'تم تسجيلك بنجاح — هذه أبرز ما يمكنك فعله الآن',
              body: `${p('تم تسجيلك بنجاح! هذه أبرز ما يمكنك فعله الآن:')}
${linkItem('https://www.marfa.sa/meetings', '🏛️ لقاءات دراسات الحالة', 'كل جمعة — نقاش حالات حقيقية مع زملائك')}
${linkItem('https://www.marfa.sa/advisor', '🧠 مستشار مرفأ 360° — حلّل فكرتك', 'يحلل فكرة مشروعك من 6 زوايا خلال دقائق')}
${linkItem('https://www.marfa.sa/learn/glossary', '📚 قاموس المصطلحات التجارية', 'مصطلحات ثنائية اللغة — ومصطلح الأسبوع على بريدك كل اثنين')}
${linkItem('https://www.marfa.sa/jobs', '💼 فرص وظيفية', 'وظائف محدّثة من كبرى المنصات في السعودية')}
${button('https://www.marfa.sa/dashboard/hub', '🚢 ادخل إلى مرساك')}`,
            }),
          });
        } catch {} // silent fail — don't block auth
      });
    }

    return NextResponse.json({
      success: true,
      is_new_user: isNewUser,
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع' },
      { status: 500 }
    );
  }
}
