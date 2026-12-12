// GET /api/progress/unsubscribe?u=<profile id>&t=<token> — one-click opt-out from progress emails.

import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { validUnsubscribe } from '@/lib/progress/notify';

const page = (msg: string) =>
    new NextResponse(
        `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>مرفأ</title>
<body style="font-family:Cairo,sans-serif;background:#faf8f2;color:#0a0f1e;text-align:center;padding:80px 16px">
<p style="font-size:20px;font-weight:bold">${msg}</p><p><a href="https://www.marfa.sa/meetings/passport" style="color:#8a6d1f">العودة إلى الجواز</a></p></body></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );

export async function GET(request: Request) {
    const url = new URL(request.url);
    const u = url.searchParams.get('u') ?? '';
    const t = url.searchParams.get('t') ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(u) || !validUnsubscribe(u, t)) return page('الرابط غير صالح.');
    const { error } = await createServiceClient().from('progress_email_optouts').upsert({ profile_id: u }, { onConflict: 'profile_id' });
    return page(error ? 'تعذّر الحفظ، حاول لاحقاً.' : 'أوقفنا رسائل التشجيع. ستبقى رسالة إنجازك متاحة في جوازك.');
}
