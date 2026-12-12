import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createServiceClient } from '@/lib/supabase/service'
import { sendBatch } from '@/lib/resend-batch'
import { button, card, emailShell, h2, p, stat } from '@/lib/email/layout'

export const maxDuration = 60

function getResend() {
  return new Resend(process.env.RESEND_API_KEY)
}

function buildDigestHTML(email: string, name: string, data: {
  views: number
  downloads: number
  interests: number
  totalScore: number
  grade: string
}) {
  const hasSignals = data.views > 0 || data.downloads > 0 || data.interests > 0

  const signals = hasSignals
    ? card([
        data.views > 0 ? p(`👀 <b>${data.views}</b> مشاهدة لملفك هذا الأسبوع`) : '',
        data.downloads > 0 ? p(`📥 <b>${data.downloads}</b> تحميل لعرضك`) : '',
        data.interests > 0 ? p(`⭐ <b>${data.interests}</b> مستثمر أبدى اهتماماً`) : '',
      ].join(''))
    : card(p('أكمل ملفك الشخصي وارفع عرضك التقديمي لتظهر إحصائياتك هنا', { muted: true }))
  const body = `${signals}
${h2('📊 مؤشر الجاهزية الاستثمارية')}
${stat(`${data.totalScore}%`, data.grade)}
${button('https://www.marfa.sa/dashboard/hub', 'افتح لوحة التحكم')}`
  return emailShell({
    title: 'ملخصك الأسبوعي',
    subtitle: `${name}، هذه خلاصة نشاطك هذا الأسبوع`,
    preheader: `مؤشر الجاهزية ${data.totalScore}% — ${data.grade}`,
    body,
    footer: 'لإيقاف الملخص الأسبوعي، عدّل تفضيلاتك من صفحة ملفك الشخصي',
  })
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
    const supabase = createServiceClient()
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()

    // Get all profiles with weekly digest enabled
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .eq('weekly_digest_enabled', true)

    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ message: 'No subscribers with digest enabled' })
    }

    const resend = getResend()
    const results: { email: string; status: string }[] = []
    const emails: { from: string; to: string; subject: string; html: string }[] = []
    const emailAddrs: string[] = []

    for (const profile of profiles) {
      try {
        // Get signal counts for last 7 days
        const [viewRes, dlRes, intRes] = await Promise.all([
          supabase.from('investor_signals').select('*', { count: 'exact', head: true }).eq('entrepreneur_id', profile.id).eq('signal_type', 'profile_view').gte('created_at', weekAgo),
          supabase.from('investor_signals').select('*', { count: 'exact', head: true }).eq('entrepreneur_id', profile.id).eq('signal_type', 'deck_download').gte('created_at', weekAgo),
          supabase.from('investor_signals').select('*', { count: 'exact', head: true }).eq('entrepreneur_id', profile.id).eq('signal_type', 'interest').gte('created_at', weekAgo),
        ])

        const views = viewRes.count || 0
        const downloads = dlRes.count || 0
        const interests = intRes.count || 0

        // Get readiness score
        const { data: readiness } = await supabase
          .from('readiness_scores')
          .select('total_score, grade')
          .eq('user_id', profile.id)
          .maybeSingle()

        const totalScore = readiness?.total_score || 0
        const grade = readiness?.grade || 'D'

        // Skip users with zero signals
        if (views === 0 && downloads === 0 && interests === 0) {
          results.push({ email: profile.email || '', status: 'تم التخطي (لا توجد إشارات)' })
          continue
        }

        const name = profile.full_name || profile.email?.split('@')[0] || 'مستخدم'

        emails.push({
          from: 'Marfa <noreply@marfa.sa>',
          to: profile.email || '',
          subject: 'ملخصك الأسبوعي من مرفأ 🚀',
          html: buildDigestHTML(profile.email || '', name, { views, downloads, interests, totalScore, grade }),
        })
        emailAddrs.push(profile.email || '')
      } catch (err: unknown) {
        results.push({ email: profile.email || '', status: `فشل: ${err instanceof Error ? err.message : String(err)}` })
      }
    }

    const { failures } = await sendBatch(resend, emails)
    const failedByIndex = new Map(failures.map(f => [f.index, f.message]))
    for (let i = 0; i < emailAddrs.length; i++) {
      results.push({ email: emailAddrs[i], status: failedByIndex.has(i) ? `فشل: ${failedByIndex.get(i)}` : 'تم الإرسال' })
    }

    const sent = results.filter((r) => r.status === 'تم الإرسال').length
    const attempted = results.filter((r) => !r.status.startsWith('تم التخطي')).length

    // Notify super admin
    await resend.emails.send({
      from: 'Marfa <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 الملخص الأسبوعي — تم إرسال ${sent}/${attempted} ملخص`,
      html: `<div style="font-family:sans-serif;padding:20px"><h2>تقرير الملخص الأسبوعي</h2><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(() => {})

    return NextResponse.json({ success: true, sent, total: attempted, results })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
}
