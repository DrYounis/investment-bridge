// «رسالة إنجاز» — one A4 page. Plain CSS (no Tailwind) so the same markup renders
// in the passport page and in the server-side PDF (Chromium).

import { SIGNATORIES, SITE_URL } from '@/lib/progress/letterConfig';
import type { MemberProgress } from '@/lib/progress/compute';
import { cheerFor as cheer } from '@/lib/progress/cheer';

export const LETTER_CSS = `
.pl-page{width:210mm;height:297mm;padding:10mm 12mm;box-sizing:border-box;background:#faf8f2;font-family:Cairo,sans-serif;color:#0a0f1e;direction:rtl;margin:0 auto}
.pl-page *{box-sizing:border-box}
.pl-frame{border:3px double #c9a84c;border-radius:6mm;height:100%;padding:9mm 12mm;background:white;position:relative}
.pl-brand{color:#8a6d1f;font-weight:700;font-size:11pt;text-align:center}
.pl-h1{font-size:26pt;font-weight:900;text-align:center;margin:2mm 0 0}
.pl-sub{text-align:center;color:#64748b;font-size:11pt;margin-top:1mm}
.pl-name{text-align:center;font-size:20pt;font-weight:900;margin:3mm 0 0}
.pl-meta{text-align:center;color:#64748b;font-size:9.5pt}
.pl-hero{margin:3mm auto 1mm;text-align:center}
.pl-pct{font-size:36pt;font-weight:900;color:#c9a84c;line-height:1.1}
.pl-pctl{font-size:10.5pt;color:#64748b}
.pl-bar{height:5mm;border-radius:3mm;background:#faf8f2;border:1px solid #e3d9b8;margin:4mm 0 2mm;overflow:hidden}
.pl-bar i{display:block;float:right;height:100%;background:#c9a84c;border-radius:3mm}
.pl-stats{display:flex;gap:4mm;margin:2mm 0}
.pl-stat{flex:1;border:1px solid #e3d9b8;border-radius:4mm;padding:3mm;text-align:center}
.pl-stat b{display:block;font-size:17pt;font-weight:900}
.pl-stat span{font-size:8.5pt;color:#64748b}
.pl-h2{font-size:11pt;font-weight:900;margin:3mm 0 1.5mm;color:#8a6d1f}
.pl-units{width:100%;border-collapse:separate;border-spacing:0 1.6mm;margin:-1.6mm 0}
.pl-units td{width:50%;padding:0 0 0 1.6mm;vertical-align:top}
.pl-units td:last-child{padding:0 1.6mm 0 0}
.pl-u{height:11.5mm;border-radius:3mm;padding:1.4mm 3mm;font-size:9pt;border:1px solid #e3d9b8;color:#64748b;overflow:hidden}
.pl-u.done{border-color:#c9a84c;background:#faf8f2;color:#0a0f1e;font-weight:700}
.pl-u.off{opacity:.45}
.pl-u small{display:block;font-size:7pt;line-height:1.3;color:#64748b;font-weight:400}
.pl-msg{font-size:9.5pt;line-height:1.8;margin:3mm 0 0}
.pl-next{margin-top:3mm;border-right:3px solid #c9a84c;padding:2mm 4mm;background:#faf8f2;font-size:10pt}
.pl-sigs{display:flex;justify-content:space-between;position:absolute;bottom:17mm;left:16mm;right:16mm}
.pl-sig{width:45%;text-align:center}
.pl-line{border-bottom:1px solid #0a0f1e;margin-bottom:1.5mm;height:13mm;display:flex;align-items:flex-end;justify-content:center}
.pl-line img{max-height:12mm;max-width:100%}
.pl-sig b{font-size:11pt}
.pl-sig span{display:block;font-size:8.5pt;color:#64748b}
.pl-foot{position:absolute;bottom:8mm;left:14mm;right:14mm;text-align:center;font-size:7.5pt;color:#64748b;border-top:1px solid #e3d9b8;padding-top:2mm}
@media print{@page{size:A4;margin:0}}
`;

export default function ProgressLetter({ p, issuedAt }: { p: MemberProgress; issuedAt: Date }) {
    const date = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'long' }).format(issuedAt);
    const full = p.pathUnits.length === 10;
    const rows: (typeof p.units)[] = [];
    for (let i = 0; i < p.units.length; i += 2) rows.push(p.units.slice(i, i + 2));
    return (
        <div className="pl-page">
            <div className="pl-frame">
                <div className="pl-brand">بيت الحكمة — مرفأ · كلية الأعمال</div>
                <h1 className="pl-h1">رسالة إنجاز</h1>
                <div className="pl-sub">نحتفل معك بما أنجزته في حلقات دراسة الحالات</div>
                <div className="pl-name">{p.name}</div>
                <div className="pl-meta">
                    {p.memberNumber ? <>رقم العضوية <span dir="ltr">#{p.memberNumber}</span>{p.cohortLine ? ' · ' : ''}</> : null}
                    {p.cohortLine}
                </div>

                <div className="pl-hero">
                    <div className="pl-pct" dir="ltr">{p.pct}%</div>
                    <div className="pl-pctl">
                        {full ? 'من المسار الكامل' : 'من وحداتك'}: {p.completedInPath.length} {p.completedInPath.length === 1 ? 'وحدة مكتملة' : 'وحدات مكتملة'} من {p.pathUnits.length}
                    </div>
                    <div className="pl-bar"><i style={{ width: `${Math.max(p.pct, 2)}%` }} /></div>
                </div>

                <div className="pl-stats">
                    <div className="pl-stat"><b dir="ltr">{p.completedInPath.length} / {p.pathUnits.length}</b><span>وحدات مكتملة</span></div>
                    <div className="pl-stat"><b dir="ltr">{p.engaged} / {p.totalEpisodes}</b><span>حالة حضرتها أو استمعت إليها</span></div>
                    <div className="pl-stat"><b>{p.notes}</b><span>{p.notes === 1 ? 'ورقة قرار سلّمتها' : 'أوراق قرار سلّمتها'}</span></div>
                </div>

                <div className="pl-h2">وحداتك</div>
                <table className="pl-units"><tbody>
                    {rows.map((row, i) => (
                        <tr key={i}>
                            {row.map((u) => (
                                <td key={u.id}>
                                    <div className={`pl-u${u.complete ? ' done' : ''}${u.inPath ? '' : ' off'}`}>
                                        {u.complete ? '✓ ' : ''}{u.nameAr}
                                        {!u.complete && <small>{u.inPath ? u.status : 'خارج مسارك'}</small>}
                                    </div>
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody></table>

                <p className="pl-msg">{cheer(p)}</p>
                {p.next && <div className="pl-next"><b>خطوتك التالية:</b> «{p.next.nameAr}» — {p.next.status}.</div>}

                <div className="pl-sigs">
                    {SIGNATORIES.map((s) => (
                        <div className="pl-sig" key={s.name}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <div className="pl-line">{s.image ? <img src={`${SITE_URL}${s.image}`} alt={`توقيع ${s.name}`} /> : null}</div>
                            <b>{s.name}</b><span>{s.title}</span>
                        </div>
                    ))}
                </div>
                <div className="pl-foot">صدرت في {date} · مرفأ مجتمع تعلّم جماعي، وليس جهة تعليمية معتمدة. هذه الرسالة لا تمثل شهادة أو درجة علمية. · marfa.sa</div>
            </div>
        </div>
    );
}
