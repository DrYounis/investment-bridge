'use client';

// Unit registration card: pay once per unit (1,000 SAR + 15% VAT), full path capped at 7,500 SAR + VAT.
// Prices shown here are for display; the server recomputes them before creating the Paymob intention.

import { useState } from 'react';
import Link from 'next/link';
import { PROGRAM_UNITS } from './programData';
import { FULL_PATH_PRICE_SAR, UNIT_PRICE_SAR, quoteUnits } from '@/lib/payments/unitPricing';

const sar = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

interface Props {
    owned: number[];
    full: boolean;
    signedIn: boolean;
    preselect: number | null;
}

export default function UnitRegisterCard({ owned, full, signedIn, preselect }: Props) {
    const ownedSet = new Set(owned);
    const [picked, setPicked] = useState<number[]>(preselect && !ownedSet.has(preselect) ? [preselect] : []);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const remaining = PROGRAM_UNITS.map((u) => u.id).filter((id) => !ownedSet.has(id));
    const quote = quoteUnits(picked);

    const toggle = (id: number) =>
        setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

    const pay = async (applePay: boolean, confirmOverlap = false) => {
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/paymob/intention', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: 'units', units: picked, applePay, confirmOverlap }),
            });
            const data = await res.json();
            if (res.status === 409 && data.error === 'pending_overlap') {
                const again = window.confirm(
                    'بدأت دفعاً لهذه الوحدة قبل دقائق. إن أكملته في نافذة أخرى فلا تدفع مرة ثانية.\n\nهل أغلقت تلك النافذة دون دفع وتريد المتابعة؟',
                );
                if (again) return pay(applePay, true);
                setBusy(false);
                return;
            }
            if (!res.ok || !data.client_secret) throw new Error(data.error || 'تعذّر بدء الدفع');
            const publicKey = process.env.NEXT_PUBLIC_PAYMOB_PUBLIC_KEY;
            window.location.href = `https://ksa.paymob.com/unifiedcheckout/?publicKey=${publicKey}&clientSecret=${data.client_secret}`;
        } catch (e) {
            setError(e instanceof Error ? e.message : 'تعذّر بدء الدفع');
            setBusy(false);
        }
    };

    return (
        <section className="max-w-3xl mx-auto w-full mt-20 mb-12" id="subscribe" dir="rtl">
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-[#c9a84c]/20 shadow-[0_8px_30px_rgba(10,15,30,0.06)] space-y-6">
                <div className="text-center space-y-2">
                    <h2 className="text-2xl font-black text-[#0a0f1e]">سجّل في وحدة</h2>
                    <p className="text-sm text-[#64748b]">
                        الوحدة الواحدة {sar(UNIT_PRICE_SAR)} ريال + ضريبة القيمة المضافة 15%، تُدفع مرة واحدة.
                        المسار الكامل (10 وحدات) {sar(FULL_PATH_PRICE_SAR)} ريال + الضريبة.
                    </p>
                </div>

                {full ? (
                    <p className="text-center rounded-2xl bg-[#faf8f2] border border-[#c9a84c]/30 p-4 text-sm font-bold text-[#8a6d1f]">
                        لديك وصول كامل إلى كل الوحدات من اشتراكك أو عضويتك السابقة. لا حاجة للتسجيل.
                    </p>
                ) : (
                    <>
                        <div className="grid sm:grid-cols-2 gap-3">
                            {PROGRAM_UNITS.map((u) => {
                                const have = ownedSet.has(u.id);
                                const on = picked.includes(u.id);
                                return (
                                    <button
                                        key={u.id}
                                        type="button"
                                        disabled={have}
                                        onClick={() => toggle(u.id)}
                                        aria-pressed={on}
                                        className={`text-right rounded-2xl border-2 p-4 transition-colors ${
                                            have
                                                ? 'border-[#c9a84c]/20 bg-[#faf8f2] cursor-default'
                                                : on
                                                    ? 'border-[#c9a84c] bg-[#c9a84c]/10'
                                                    : 'border-[#e3d9b8] hover:border-[#c9a84c]/60'
                                        }`}
                                    >
                                        <span className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-[#0a0f1e]">
                                                <span className="text-xs text-[#8a6d1f]">الوحدة {u.id} · </span>{u.nameAr}
                                            </span>
                                            <span className={`shrink-0 text-xs font-bold ${have ? 'text-[#8a6d1f]' : on ? 'text-[#0a0f1e]' : 'text-[#64748b]'}`}>
                                                {have ? 'مسجّل ✓' : on ? 'مختارة ✓' : 'اختر'}
                                            </span>
                                        </span>
                                        <span className="block text-xs text-[#64748b] mt-1">{u.questionAr}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {remaining.length > 1 && (
                            <div className="text-center">
                                <button
                                    type="button"
                                    onClick={() => setPicked(picked.length === remaining.length ? [] : remaining)}
                                    className="text-sm font-bold text-[#8a6d1f] underline underline-offset-4"
                                >
                                    {picked.length === remaining.length ? 'إلغاء الاختيار' : `اختر كل الوحدات المتبقية (${remaining.length})`}
                                </button>
                            </div>
                        )}

                        {picked.length > 0 && (
                            <dl className="max-w-sm mx-auto text-sm space-y-1 rounded-2xl bg-[#faf8f2] border border-[#c9a84c]/20 p-4">
                                <div className="flex justify-between"><dt className="text-[#64748b]">{picked.length} {picked.length === 1 ? 'وحدة' : 'وحدات'}{quote.capped ? ' (سعر المسار الكامل)' : ''}</dt><dd dir="ltr">{sar(quote.baseSar)} SAR</dd></div>
                                <div className="flex justify-between"><dt className="text-[#64748b]">ضريبة القيمة المضافة 15%</dt><dd dir="ltr">{sar(quote.vatSar)} SAR</dd></div>
                                <div className="flex justify-between font-black text-[#0a0f1e] border-t border-[#c9a84c]/20 pt-1"><dt>الإجمالي</dt><dd dir="ltr">{sar(quote.totalSar)} SAR</dd></div>
                            </dl>
                        )}

                        <div className="flex flex-col sm:flex-row justify-center gap-3">
                            {!signedIn ? (
                                <Link
                                    href="/login?redirect=/meetings%23subscribe"
                                    className="text-center px-8 py-4 font-bold rounded-2xl bg-[#c9a84c] text-[#0a0f1e] hover:bg-[#8a6d1f] hover:text-[#faf8f2]"
                                >
                                    سجّل دخولك للتسجيل
                                </Link>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        disabled={!picked.length || busy}
                                        onClick={() => pay(false)}
                                        className="px-8 py-4 font-bold rounded-2xl bg-[#c9a84c] text-[#0a0f1e] hover:bg-[#8a6d1f] hover:text-[#faf8f2] disabled:bg-[#e3d9b8] disabled:text-[#64748b]"
                                    >
                                        {busy ? 'جارٍ التحويل…' : picked.length ? `ادفع بالبطاقة — ${sar(quote.totalSar)} ريال` : 'اختر وحدة'}
                                    </button>
                                    {picked.length > 0 && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => pay(true)}
                                            className="px-8 py-4 font-bold rounded-2xl bg-[#0a0f1e] text-white disabled:opacity-60"
                                        >
                                            Apple Pay
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                        {error && <p className="text-center text-sm font-bold text-[#8a6d1f]">{error}</p>}
                    </>
                )}

                <p className="text-center text-xs text-[#64748b]">
                    🔒 دفع آمن عبر Paymob. الأسعار شاملة ضريبة القيمة المضافة عند الدفع. مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة.
                </p>
            </div>
        </section>
    );
}
