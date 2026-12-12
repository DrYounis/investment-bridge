import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createServiceClient } from '@/lib/supabase/service';
import { SCHEDULE_DATA, getFridayDates, getMeetingDate, getMeetingNumberForFriday, formatDate, TOTAL_MEETINGS, type YouTubeLink } from '@/app/components/marfa/scheduleData';
import { button, callout, card, emailShell, esc, h2, linkItem, p } from '@/lib/email/layout';
import { sendBatch } from '@/lib/resend-batch';

export const maxDuration = 60;

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

function getLastFriday(): { dateStr: string; meetingNumber: number; case: string; topic: string } {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 5=Friday, 6=Sat
  const daysSinceFriday = (dayOfWeek - 5 + 7) % 7;

  const friday = new Date(now);
  friday.setDate(friday.getDate() - daysSinceFriday);

  const dateStr = formatDate(friday);

  // meeting number from the single source of truth (accounts for the postponement)
  const meetingNumber = getMeetingNumberForFriday(friday) ?? 0;

  const idx = meetingNumber - 1;
  const entry = idx >= 0 && idx < SCHEDULE_DATA.length ? SCHEDULE_DATA[idx] : SCHEDULE_DATA[0];

  return { dateStr, meetingNumber, case: entry.case, topic: entry.topic };
}

function buildMajlisReminderHTML(
  email: string,
  meeting: ReturnType<typeof getLastFriday>,
  questionText: string,
  deadlineDate: string,
  nextN: number,
  youtubeLinks?: YouTubeLink[],
  glossaryTerms?: Array<{ arabic_term: string; english_term: string }>,
) {
  const nextEntry = nextN >= 1 && nextN <= TOTAL_MEETINGS ? SCHEDULE_DATA[nextN - 1] : null;

  const videos = youtubeLinks && youtubeLinks.length
    ? `${h2('🎬 فيديوهات الحالة — شاهد قبل الإجابة')}${youtubeLinks.map((l) => linkItem(l.url, `▶️ ${esc(l.label)}`)).join('')}`
    : '';
  const terms = glossaryTerms && glossaryTerms.length
    ? `${h2('📚 مصطلحات مفيدة لهذه الحالة')}${p(glossaryTerms.map((g) => `<span style="display:inline-block;background:#faf8f2;border:1px solid #e3d9b8;border-radius:20px;padding:6px 14px;margin:0 0 6px 4px;font-size:15px;">${esc(g.arabic_term)}</span>`).join(' '))}${p('<a href="https://www.marfa.sa/learn/glossary" style="color:#8a6d1f;font-weight:700;">تصفّح القاموس كاملاً ←</a>', { size: 15 })}`
    : '';
  const body = `${card(`${h2(`اللقاء ${meeting.meetingNumber} انتهى… والقرار الآن قرارك`)}${p(`ناقشنا ${esc(meeting.case)} — لكن المجلس الاستشاري لا يكتفي بالحضور. سؤال الحالة بانتظارك، وإجابتك تُقيَّم من المستشار بدرجة من 5.`)}`)}
${videos}
${h2(`📋 سؤال الحالة — ${esc(meeting.topic)}`)}
${p(esc(questionText))}
${callout(`<b>⏳ آخر موعد للإجابة: قبل ${esc(deadlineDate)}</b><br><span style="color:#64748b;font-size:15px;">إجابات المجلس الاستشاري تدخل في تقييمك الشهري — الحضور وحده لا يكفي.</span>`)}
${button(`https://www.marfa.sa/meetings/majlis/${meeting.meetingNumber}`, 'أجب الآن في المجلس الاستشاري ←')}
${p('تحتاج تسجيل الدخول بحسابك في مرفأ', { muted: true, size: 13 })}
${terms}
${nextEntry ? card(`${p(`🔭 <b>الأسبوع القادم:</b> ${esc(nextEntry.case)} — ${esc(nextEntry.topic)}`)}${p('احضر وقد قرأت الحالة… ثم واجه سؤالها.', { muted: true, size: 14 })}`) : ''}`;
  return emailShell({
    title: `سؤال المجلس — اللقاء ${meeting.meetingNumber}`,
    subtitle: '🏛️ المجلس الاستشاري',
    preheader: `آخر موعد للإجابة قبل ${deadlineDate}`,
    body,
  });
}

function isCronAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get('authorization');
  if (authHeader === `Bearer ${cronSecret}`) return true;
  return false;
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Guard: only run on Saturday (Vercel can trigger on deploy)
  if (new Date().getUTCDay() !== 6) {
    return NextResponse.json({ skipped: true, reason: 'Not Saturday' });
  }

  try {
    const supabase = createServiceClient();

    // ── Meeting resolution (backwards-looking: most recent past-or-today Friday) ──
    const meeting = getLastFriday();
    const finishedN = meeting.meetingNumber;

    if (finishedN < 1 || finishedN > TOTAL_MEETINGS) {
      return NextResponse.json({ skipped: true, reason: 'no active meeting' });
    }

    const nextN = finishedN + 1;

    // ── Deadline: upcoming Friday, or finished Friday + 7 days if past last meeting ──
    let deadlineDate: string;
    if (nextN <= TOTAL_MEETINGS) {
      const fridayDates = getFridayDates();
      deadlineDate = formatDate(fridayDates[nextN - 1]);
    } else {
      const finishedDate = getMeetingDate(finishedN - 1);
      finishedDate.setDate(finishedDate.getDate() + 7);
      deadlineDate = formatDate(finishedDate);
    }

    // ── Fetch question ──
    const { data: questionRow, error: qErr } = await supabase
      .from('majlis_quiz_questions')
      .select('question')
      .eq('meeting_number', finishedN)
      .maybeSingle();

    if (qErr || !questionRow) {
      return NextResponse.json({ skipped: true, reason: `no question for meeting ${finishedN}` });
    }

    const questionText = questionRow.question;

    // ── Fetch subscribers ──
    const { data: subscribers } = await supabase
      .from('meeting_subscribers')
      .select('email')
      .order('subscribed_at', { ascending: true });

    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({ message: 'No subscribers found' });
    }

    const { searchParams } = new URL(request.url);
    const singleEmail = searchParams.get('email');

    // ── Exclusion set: subscribers who already answered ──
    // Normalize subscriber emails for profile lookup
    const subscriberEmails = subscribers.map(s => s.email.trim().toLowerCase());

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, email')
      .in('email', subscriberEmails);

    // Build a map: normalized email → profile id
    const emailToProfileId = new Map<string, string>();
    if (profiles) {
      for (const p of profiles) {
        emailToProfileId.set((p.email || '').trim().toLowerCase(), p.id);
      }
    }

    const { data: answers } = await supabase
      .from('majlis_quiz_answers')
      .select('user_id')
      .eq('meeting_number', finishedN);

    const answeredUserIds = new Set((answers || []).map(a => a.user_id));

    // ── Build recipient list ──
    const recipients: { email: string; excluded: boolean }[] = [];

    for (const sub of subscribers) {
      // Test mode: single email filter
      if (singleEmail && sub.email !== singleEmail) continue;

      const normalizedEmail = sub.email.trim().toLowerCase();
      const profileId = emailToProfileId.get(normalizedEmail);

      // Exclude only if profile exists AND has answered
      const excluded = singleEmail ? false : (profileId ? answeredUserIds.has(profileId) : false);
      recipients.push({ email: sub.email, excluded });
    }

    if (recipients.length === 0) {
      return NextResponse.json({ message: singleEmail ? `Email not found: ${singleEmail}` : 'No recipients to send to' });
    }

    // ── Send emails ──
    const resend = getResend();
    const results: { email: string; status: string }[] = [];

    const targeted = recipients.filter(r => !r.excluded);
    const skipped = recipients.filter(r => r.excluded);
    for (const r of skipped) {
      results.push({ email: r.email, status: 'تم التخطي (أجاب مسبقاً)' });
    }

    const youtubeLinks = SCHEDULE_DATA[finishedN - 1]?.youtubeLinks;
    const glossaryKeywords = SCHEDULE_DATA[finishedN - 1]?.glossaryKeywords;

    // ── Fetch related glossary terms ──
    let glossaryTerms: Array<{ arabic_term: string; english_term: string }> = [];
    if (glossaryKeywords && glossaryKeywords.length > 0) {
      const { data: allTerms } = await supabase
        .from('marfa_glossary_terms')
        .select('arabic_term, english_term')
        .order('term_number', { ascending: true });

      if (allTerms) {
        const scored = allTerms.map((t) => {
          const haystack = `${t.arabic_term} ${t.english_term}`;
          let score = 0;
          for (const kw of glossaryKeywords) {
            if (haystack.includes(kw)) score++;
          }
          return { term: t, score };
        });
        glossaryTerms = scored
          .filter(s => s.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map(s => s.term);
      }
    }

    const subject = `🏛️ المجلس الاستشاري بانتظار قرارك — سؤال حالة اللقاء ${finishedN} | آخر موعد ${deadlineDate}`;

    const emails = targeted.map((r) => ({
      from: 'Marfa Advisory <noreply@marfa.sa>',
      to: r.email,
      subject,
      html: buildMajlisReminderHTML(r.email, meeting, questionText, deadlineDate, nextN, youtubeLinks, glossaryTerms),
    }));

    const { failures } = await sendBatch(resend, emails);
    const failedByIndex = new Map(failures.map(f => [f.index, f.message]));
    for (let i = 0; i < targeted.length; i++) {
      const r = targeted[i];
      results.push({ email: r.email, status: failedByIndex.has(i) ? `فشل: ${failedByIndex.get(i)}` : 'تم الإرسال' });
    }

    // ── Admin report ──
    const sent = results.filter(r => r.status === 'تم الإرسال').length;
    await resend.emails.send({
      from: 'Marfa Advisory <noreply@marfa.sa>',
      to: 'op.younis@gmail.com',
      subject: `📋 تقرير تذكير المجلس الاستشاري — تم إرسال ${sent}/${targeted.length} تذكير للقاء ${finishedN}`,
      html: `<div style="font-family: sans-serif; padding: 20px;"><h2>تقرير تذكير المجلس الاستشاري</h2><p>اللقاء: ${finishedN} — ${meeting.dateStr}</p><p>السؤال: ${questionText}</p><pre>${JSON.stringify(results, null, 2)}</pre></div>`,
    }).catch(e => console.error('[majlis-quiz-reminder] admin report', e));

    return NextResponse.json({ success: true, sent, total: targeted.length, results });
  } catch (err: unknown) {
    console.error('[majlis-quiz-reminder]', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
