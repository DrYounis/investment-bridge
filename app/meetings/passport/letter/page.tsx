import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { computeProgress } from '@/lib/progress/compute';
import ProgressLetter, { LETTER_CSS } from '@/app/components/marfa/ProgressLetter';
import PrintButton from '@/app/components/marfa/PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'رسالة إنجاز | مرفأ' };

/** The member's current «رسالة إنجاز», printable to PDF. */
export default async function LetterPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login?redirect=/meetings/passport/letter');
    const p = await computeProgress(user.id);
    if (!p) redirect('/meetings/passport');

    return (
        <div className="min-h-screen bg-[#faf8f2] print:bg-white" dir="rtl">
            <style>{LETTER_CSS}</style>
            <main className="pt-28 pb-16 px-4 print:p-0 space-y-6">
                <div className="flex justify-center gap-4 print:hidden">
                    <PrintButton label="طباعة أو حفظ PDF" />
                    <Link href="/meetings/passport" className="rounded-full px-5 py-2 text-sm font-bold border border-[#c9a84c] text-[#8a6d1f]">العودة إلى الجواز</Link>
                </div>
                <div className="overflow-x-auto print:overflow-visible">
                    <ProgressLetter p={p} issuedAt={new Date()} />
                </div>
            </main>
        </div>
    );
}
