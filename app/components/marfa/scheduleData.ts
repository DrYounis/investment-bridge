// Shared schedule data — single source of truth for both MeetingsSchedule and Majlis

// Cumulative postponements: each entry shifts every meeting from `fromIndex` onward
// by `days`. Applied in order, so a meeting can be shifted by more than one entry.
//
// 1. اللقاء 10 (originally Friday 2026-08-21) postponed one week → 2026-08-28.
//    Meetings 1–9 keep their original dates; meetings 10+ shift +7 days.
// 2. اللقاء 12 (originally Friday 2026-09-11) postponed two weeks → 2026-09-25,
//    because a special AI session (see AI_SPECIAL_SESSION) occupies Friday 2026-09-18.
//    Meetings 12+ shift an additional +14 days (total +21 from base, +14 vs prior).
// 3. اللقاء 20 (originally Friday 2026-11-20) postponed one week → 2026-11-27,
//    because a special AI session occupies Friday 2026-11-20.
//    Meetings 20+ shift an additional +7 days (total +28 from base).
const BASE_FRIDAY = new Date(2026, 5, 19); // اللقاء 1
const POSTPONEMENTS = [
  { fromIndex: 9, days: 7 },   // اللقاء 10
  { fromIndex: 11, days: 14 }, // اللقاء 12 (AI week, 2-week shift)
  { fromIndex: 19, days: 7 },  // اللقاء 20 (AI session 2026-11-20)
];

/** Friday date a given 0-based meeting index occurs on (applies all postponements). */
export function getMeetingDate(index: number): Date {
  const d = new Date(BASE_FRIDAY);
  let extra = 0;
  for (const p of POSTPONEMENTS) {
    if (index >= p.fromIndex) extra += p.days;
  }
  d.setDate(d.getDate() + index * 7 + extra);
  return d;
}

export function getFridayDates(): Date[] {
  return SCHEDULE_DATA.map((_, i) => getMeetingDate(i));
}

/** 1-based meeting number for a Friday date, or null if no regular meeting falls on that Friday (postponed gap or AI week). */
export function getMeetingNumberForFriday(friday: Date): number | null {
  const day = new Date(friday);
  day.setHours(0, 0, 0, 0);
  for (let i = 0; i < SCHEDULE_DATA.length; i++) {
    const d = getMeetingDate(i);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() === day.getTime()) return i + 1;
  }
  return null;
}

export function formatDate(date: Date): string {
  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function getThisFridayIndex(): number {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const friday = new Date(now);
  const daysFromFriday = (5 - dayOfWeek + 7) % 7;
  friday.setDate(friday.getDate() + daysFromFriday);
  const n = getMeetingNumberForFriday(friday);
  if (n !== null) return n - 1;
  // Gap Friday (postponed/AI week): fall back to the latest meeting that already happened.
  const target = new Date(friday);
  target.setHours(0, 0, 0, 0);
  let latest = -1;
  for (let i = 0; i < SCHEDULE_DATA.length; i++) {
    const d = getMeetingDate(i);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() < target.getTime()) latest = i;
  }
  return latest;
}

export interface YouTubeLink {
  label: string;
  url: string;
}

export interface ScheduleEntry {
  encounter: string;
  topic: string;
  case: string;
  challenge: string;
  pdf: string;
  arPdf: string;
  youtubeLinks?: YouTubeLink[];
  /** Arabic keywords used to auto-select glossary terms for this meeting's topic */
  glossaryKeywords?: string[];
  /** Optional student study guide PDF path */
  studyGuide?: string;
}

export const SCHEDULE_DATA: ScheduleEntry[] = [
  { encounter: "اللقاء 1",  topic: "الاستراتيجية",        case: 'حالة "Airbnb" في البدايات',               challenge: "كيف تقنع المستثمر بفكرة \"تأجير خيام أو غرف\" بينما يوجد فنادق؟ (إسقاط على سياحة حائل).",         pdf: "/case-studies/Airbnb_Strategy_Case_Study.pdf", arPdf: "/case-studies/Airbnb_Strategy_Arabic_Case_Study.pdf", glossaryKeywords: ["استراتيجية", "استراتيجي", "تخطيط", "نموذج عمل", "رؤية", "خطة", "تنافس"] },
  { encounter: "اللقاء 2",  topic: "القيادة",             case: 'حالة "Zappos" في خدمة العملاء',            challenge: "هل يمكن بناء ثقافة مؤسسية تجعل الموظف يضحي من أجل العميل؟ وكيف نطبق ذلك في مشاريعنا؟",            pdf: "/case-studies/Zappos_Leadership_Case_Study.pdf", arPdf: "/case-studies/Zappos_Leadership_Arabic_Case_Study.pdf", glossaryKeywords: ["قيادة", "قائد", "ثقافة مؤسسية", "فريق", "تحفيز", "تفويض", "موظف"] },
  { encounter: "اللقاء 3",  topic: "المالية",             case: 'حالة "WeWork" (الفشل المالي)',             challenge: "كيف تحولت شركة بمليارات الدولارات إلى الإفلاس؟ فهم الفرق بين \"النمو\" و\"الربحية\".",           pdf: "/case-studies/WeWork_Finance_Case_Study.pdf", arPdf: "/case-studies/WeWork_Finance_Arabic_Case_Study.pdf", glossaryKeywords: ["مالية", "مالي", "ربح", "خسارة", "تمويل", "إيرادات", "مصروف", "سيولة", "تدفق نقدي", "ميزانية"] },
  { encounter: "اللقاء 4",  topic: "التسويق",             case: 'حالة "Liquid Death" (تسويق المياه)',       challenge: "كيف تبيع منتجاً عادياً جداً (ماء) ببراند عبقري؟ درس في التميز البصري.",                         pdf: "/case-studies/Liquid_Death_Marketing_Case_Study.pdf", arPdf: "/case-studies/Liquid_Death_Marketing_Arabic_Case_Study.pdf", glossaryKeywords: ["تسويق", "تسويقي", "علامة تجارية", "براند", "عميل", "سوق", "مستهلك", "إعلان", "تموضع"] },
  { encounter: "اللقاء 5",  topic: "العمليات",            case: 'حالة "Amazon Logistics"',                  challenge: "كيف تدار العمليات لتقليل الهدر؟ (مناقشة تطبيقها في توريد الأغذية والمشروبات لسلسلة مقاهي).", pdf: "/case-studies/Amazon_Operations_Case_Study.pdf", arPdf: "/case-studies/Amazon_Operations_Arabic_Case_Study.pdf", glossaryKeywords: ["عمليات", "تشغيلي", "سلسلة توريد", "لوجستيات", "كفاءة", "إنتاج", "مخزون", "جودة"] },
  { encounter: "اللقاء 6",  topic: "التفاوض",             case: 'حالة "Shark Tank"',                        challenge: "تحليل صفقات حقيقية: لماذا رفض المستثمر فكرة عبقرية؟ ولماذا قبل فكرة بسيطة؟",                  pdf: "/case-studies/SharkTank_Negotiation_Case_Study.pdf", arPdf: "/case-studies/SharkTank_Negotiation_Arabic_Case_Study.pdf", studyGuide: "/case-studies/SharkTank_Study_Guide.pdf", youtubeLinks: [{ label: "Scrub Daddy (S4E7)", url: "https://www.youtube.com/watch?v=um-iVXiXedc" }, { label: "Ring (S5E9)", url: "https://www.youtube.com/watch?v=ae5MssJ8en4" }], glossaryKeywords: ["تفاوض", "صفقة", "اتفاق", "عقد", "شراكة", "تقييم", "استثمار"] },
  { encounter: "اللقاء 7",  topic: "حوكمة الشركات",       case: 'حالة "Saudi German Health"',               challenge: "إدانة 11 عضو مجلس إدارة ولجنة مراجعة بتضخيم إيرادات بـ 358 مليون ريال.",                     pdf: "/case-studies/Saudi_German_Health_Case_Study.pdf", arPdf: "/case-studies/Saudi_German_Health_Arabic_Case_Study.pdf", glossaryKeywords: ["حوكمة", "مجلس إدارة", "مساهم", "امتثال", "شفافية", "تدقيق", "رقابة", "أخلاقي"] },
  { encounter: "اللقاء 8", topic: "تآكل الهوامش", case: 'حالة "نايس ون" (تداول: 4193)', challenge: "من هامش ربح 7.13% في «السنة الذهبية» 2024 (مبيعات تجاوزت المليار ريال) إلى خسارة صافية 19.93 مليون ريال في الربع الثاني 2026 بهامش -10.5%. كيف تتآكل الأرباح رغم ثبات المبيعات؟ وما علامات الإنذار المبكر التي كان يجب رصدها منذ الإدراج؟", pdf: "/case-studies/NiceOne_Margins_Case_Study.pdf", arPdf: "/case-studies/NiceOne_Margins_Arabic_Case_Study.pdf", glossaryKeywords: ["هامش", "ربحية", "خسارة", "إيرادات", "تكلفة", "نمو", "قوائم مالية", "اكتتاب", "إدراج", "سيولة"] },
  { encounter: "اللقاء 9",  topic: "الابتكار",            case: 'حالة "Netflix" في الابتكار',               challenge: "كيف تُقدم على تدمير نموذج عملك الناجح حالياً لتبني نموذجاً جديداً، قبل أن يفعلها منافس؟",    pdf: "/case-studies/Netflix_Innovation_Case_Study.pdf", arPdf: "/case-studies/Netflix_Innovation_Arabic_Case_Study.pdf", glossaryKeywords: ["ابتكار", "إبداع", "تطوير", "تقنية", "تحول", "تغيير", "نموذج عمل"] },
  { encounter: "اللقاء 10", topic: "الاندماج والاستحواذ", case: 'حالة "عِلم" (تداول: 7203) — صفقة ثقة', challenge: "استحواذ عِلم على «ثقة» من صندوق الاستثمارات العامة — مساهمها الأكبر — بـ 3.4 مليار ريال (~19 ضعف الأرباح) بتمويل معظمه دين. متى يكون شراء النمو أذكى من بنائه؟ وكيف تُحمى حقوق صغار المساهمين في صفقات الأطراف ذات العلاقة؟", pdf: "/case-studies/Elm_MnA_Case_Study.pdf", arPdf: "/case-studies/Elm_MnA_Arabic_Case_Study.pdf", glossaryKeywords: ["استحواذ", "اندماج", "شهرة", "تقييم", "تمويل", "دين", "حوكمة", "مساهم", "تآزر", "أطراف ذات علاقة"] },
  { encounter: "اللقاء 11",  topic: "الموارد البشرية",     case: 'حالة "Google Project Aristotle"',          challenge: "ما الذي يصنع فريقاً عالي الأداء فعلاً؟ الأمان النفسي مقابل \"تجميع النجوم\".",               pdf: "/case-studies/Google_Aristotle_HR_Case_Study.pdf", arPdf: "/case-studies/Google_Aristotle_HR_Arabic_Case_Study.pdf", glossaryKeywords: ["موارد بشرية", "موظف", "توظيف", "تدريب", "ثقافة", "فريق", "أداء", "تحفيز", "قيادة"] },
  { encounter: "اللقاء 12", topic: "اقتصاديات التأمين", case: 'حالة "التعاونية" (تداول: 8010) — سرّ العائم', challenge: "هامش صافٍ ~5% فقط — نفس الرقم الذي أنذر بانهيار نايس ون — لكنه هنا نموذج ممتاز: محفظة استثمارات 12.6 مليار ريال ممولة من أقساط العملاء تدر 764 مليون سنوياً. متى يكون الهامش الرفيع صحياً؟ وما ضوابط «العائم» حتى لا يتحول امتيازه إلى دين؟", pdf: "/case-studies/Tawuniya_Insurance_Case_Study.pdf", arPdf: "/case-studies/Tawuniya_Insurance_Arabic_Case_Study.pdf", glossaryKeywords: ["تأمين", "اكتتاب", "أقساط", "مطالبات", "عائم", "معدل الخسارة", "إعادة تأمين", "ملاءة", "استثمار", "هامش"] },
  { encounter: "اللقاء 13", topic: "إدارة المخاطر",        case: 'حالة "Theranos" الاحتيال',                 challenge: "كيف يكتشف المستثمر علامات الخطر مبكراً قبل ضخ رأس المال؟",                                   pdf: "/case-studies/Theranos_Risk_Case_Study.pdf", arPdf: "/case-studies/Theranos_Risk_Arabic_Case_Study.pdf", glossaryKeywords: ["مخاطر", "خطر", "تأمين", "أزمة", "احتيال", "رقابة", "تدقيق", "امتثال"] },
  { encounter: "اللقاء 14", topic: "التوسع الدولي",        case: 'حالة "IKEA" في التوسع',                   challenge: "كيف توازن الشركة بين \"المعيار العالمي\" و\"التكيف المحلي\"؟",                                pdf: "/case-studies/IKEA_Expansion_Case_Study.pdf", arPdf: "/case-studies/IKEA_Expansion_Arabic_Case_Study.pdf", glossaryKeywords: ["توسع", "دولي", "تصدير", "عالمي", "امتياز", "سوق", "نمو", "توسع"] },
  { encounter: "اللقاء 15", topic: "إدارة الأزمات",        case: 'حالة "Johnson & Johnson" — أزمة تايلينول', challenge: "كيف تدار أزمة ثقة المستهلك بشفافية تحفظ سمعة العلامة التجارية بدلاً من تدميرها؟",           pdf: "/case-studies/JnJ_Crisis_Case_Study.pdf", arPdf: "/case-studies/JnJ_Crisis_Arabic_Case_Study.pdf", glossaryKeywords: ["أزمة", "أزمات", "سمعة", "ثقة", "عميل", "مستهلك", "سلامة", "استدعاء"] },
  { encounter: "اللقاء 16", topic: "الاستدامة والمسؤولية", case: 'حالة "Patagonia"',                         challenge: "هل يمكن أن يتوافق الربح مع القيم؟",                                                             pdf: "/case-studies/Patagonia_Sustainability_Case_Study.pdf", arPdf: "/case-studies/Patagonia_Sustainability_Arabic_Case_Study.pdf", glossaryKeywords: ["استدامة", "مسؤولية", "بيئة", "مجتمع", "أخلاقي", "اجتماعي", "قيم"] },
  { encounter: "اللقاء 17", topic: "دراسة الجدوى",         case: 'حالة "Quibi" الفشل الذريع',                challenge: "لماذا يفشل مشروع ضخم التمويل وبفريق نجوم؟",                                                  pdf: "/case-studies/Quibi_Feasibility_Case_Study.pdf", arPdf: "/case-studies/Quibi_Feasibility_Arabic_Case_Study.pdf", glossaryKeywords: ["جدوى", "تقييم", "مشروع", "خطة عمل", "تمويل", "ربح", "استثمار", "عائد"] },

  // === لقاءات أغسطس 2026 — 5 حالات نجاح سعودية + 5 عالمية ===
  { encounter: "اللقاء 18", topic: "الربحية في نموذج التوصيل", case: 'حالة "جاهز" (تداول: 9526)',               challenge: "كيف تربح شركة توصيل طعام في سوق تحرق فيه عمالقة عالمية كـ Uber Eats وDoorDash مليارات الدولارات؟", pdf: "/case-studies/Jahez_Profitability_Case_Study.pdf", arPdf: "/case-studies/Jahez_Profitability_Arabic_Case_Study.pdf", glossaryKeywords: ["توصيل", "ربحية", "كثافة", "اقتصاديات الحجم", "هامش", "توسع", "طلب"] },
  { encounter: "اللقاء 19", topic: "التقنية المالية",       case: 'حالة "رسن" (تداول: 8313)',                  challenge: "كيف تحوّلت شركة وساطة تأمين رقمية إلى منصة بهوامش SaaS؟ إيرادات نمت 82% وهامش ربح 41.2%.",        pdf: "/case-studies/Rasan_Insurtech_Case_Study.pdf", arPdf: "/case-studies/Rasan_Insurtech_Arabic_Case_Study.pdf", glossaryKeywords: ["تقنية مالية", "تأمين", "وساطة", "رافعة تشغيلية", "أصول خفيفة", "بيع متقاطع", "هامش", "إيرادات"] },
  { encounter: "اللقاء 20", topic: "التمويل المشروعي",      case: 'حالة "أكوا" (تداول: 2082)',                 challenge: "70 مليار ريال إغلاقات مالية لـ15 مشروعاً في عام واحد — كيف تموّل النمو الهائل دون أن يبتلعك الدين؟", pdf: "/case-studies/ACWAPower_Global_Expansion_Case_Study.pdf", arPdf: "/case-studies/ACWAPower_Global_Expansion_Arabic_Case_Study.pdf", glossaryKeywords: ["تمويل مشروعي", "طاقة", "دين", "أسهم", "ربح معدل", "عقود طويلة", "توسع دولي", "ملاءة"] },
  { encounter: "اللقاء 21", topic: "التكامل الرأسي",        case: 'حالة "المراعي" (تداول: 2280)',              challenge: "من مزرعة ألبان محلية إلى أكبر شركة أغذية متكاملة رأسياً في الخليج — لماذا يصعب تقليد هذا النموذج؟", pdf: "/case-studies/Almarai_Vertical_Integration_Case_Study.pdf", arPdf: "/case-studies/Almarai_Vertical_Integration_Arabic_Case_Study.pdf", glossaryKeywords: ["تكامل رأسي", "حاجز دخول", "سلسلة إنتاج", "أمن غذائي", "توسع", "زراعة", "أعلاف", "تصنيع"] },
  { encounter: "اللقاء 22", topic: "التحول الرقمي",         case: 'حالة "مجموعة STC"',                         challenge: "كيف تُعيد شركة اتصالات ناضجة تعريف نفسها كمجموعة تقنية عبر السحابة السيادية والبنك الرقمي؟",      pdf: "/case-studies/STC_DigitalTransformation_Case_Study.pdf", arPdf: "/case-studies/STC_DigitalTransformation_Arabic_Case_Study.pdf", glossaryKeywords: ["تحول رقمي", "اتصالات", "سحابة", "سيادة بيانات", "بنك رقمي", "تنويع", "كفاءة تشغيلية"] },
  { encounter: "اللقاء 23", topic: "إعادة التموضع الاستراتيجي", case: 'حالة "Nvidia"',                         challenge: "من كروت شاشة للألعاب إلى محرك ثورة الذكاء الاصطناعي — كيف يخلق رهان على منصة برمجية لعقد كامل خندقاً تنافسياً لا يُقهر؟", pdf: "/case-studies/Nvidia_Repositioning_Case_Study.pdf", arPdf: "/case-studies/Nvidia_Repositioning_Arabic_Case_Study.pdf", glossaryKeywords: ["تموضع استراتيجي", "منصة", "ذكاء اصطناعي", "نظام بيئي", "رهان طويل", "تركّز عملاء", "قوة تسعيرية"] },
  { encounter: "اللقاء 24", topic: "الإنقاذ من الإفلاس",    case: 'حالة "LEGO"',                               challenge: "كيف تحولت LEGO من شفا الإفلاس عام 2003 إلى أفضل عام في تاريخها 2025 عبر استراتيجية «العودة إلى الطوبة»؟", pdf: "/case-studies/LEGO_Turnaround_Case_Study.pdf", arPdf: "/case-studies/LEGO_Turnaround_Arabic_Case_Study.pdf", glossaryKeywords: ["إنقاذ", "إفلاس", "إعادة هيكلة", "تركيز", "تبسيط", "تكلفة", "شراكة", "هوية"] },
  { encounter: "اللقاء 25", topic: "التوسع في الأسواق الناشئة", case: 'حالة "Nubank"',                         challenge: "131 مليون عميل بتكلفة خدمة 0.80 دولار فقط للعميل — كيف يربح الفينتك في سوق ناشئ اعتادت شركات التقنية المالية على الخسارة فيه؟", pdf: "/case-studies/Nubank_EmergingMarketScale_Case_Study.pdf", arPdf: "/case-studies/Nubank_EmergingMarketScale_Arabic_Case_Study.pdf", glossaryKeywords: ["فينتك", "تضمين مالي", "تكلفة خدمة", "سوق ناشئ", "رقمي", "قاعدة عملاء", "رافعة تشغيلية"] },
  { encounter: "اللقاء 26", topic: "استراتيجية الندرة",     case: 'حالة "Ferrari"',                            challenge: "شحنت سيارات أقل وربحت أكثر — كيف تنمو شركة بتقليل ما تبيعه عمداً؟",                              pdf: "/case-studies/Ferrari_Scarcity_Pricing_Case_Study.pdf", arPdf: "/case-studies/Ferrari_Scarcity_Pricing_Arabic_Case_Study.pdf", glossaryKeywords: ["ندرة", "تسعير", "حصرية", "قيمة", "علامة تجارية", "فاخر", "طلب", "هامش"] },
  { encounter: "اللقاء 27", topic: "القيادة التعافيية",     case: 'حالة "Starbucks"',                          challenge: "الرئيس التنفيذي الجديد خفّض الربح للنصف عمداً لإنقاذ الشركة — متى تكون التضحية بالربح اليوم استثماراً في البقاء غداً؟", pdf: "/case-studies/Starbucks_RecoveryLeadership_Case_Study.pdf", arPdf: "/case-studies/Starbucks_RecoveryLeadership_Arabic_Case_Study.pdf", glossaryKeywords: ["قيادة", "تعافٍ", "تحول", "استثمار استراتيجي", "مؤشرات مبكرة", "حركة عملاء", "تكلفة إعادة هيكلة"] },
];

export const TOTAL_MEETINGS = SCHEDULE_DATA.length; // 27

// ── Special sessions (not part of the 27 case-study meetings) ──
export interface SpecialSession {
  title: string;
  date: Date;
  presenter: string;
}

/** One-off AI session occupying the Friday that would otherwise be a postponed gap. */
export const AI_SPECIAL_SESSION: SpecialSession = {
  title: 'الذكاء الاصطناعي',
  date: new Date(2026, 8, 18), // الجمعة 18 سبتمبر 2026
  presenter: 'المهندس أحمد يونس — الرئيس التنفيذي للتقنية في مرفأ',
};

// ── Academic master modules (separate from the 27 real case studies) ───────
// GENERATED by scripts/build_academic_modules_ts.py from content/master-modules/ — do not hand-edit.
// sourceType classification rule:
//   'disguised'     — built around a known PUBLIC event/number (announced funding
//     round, acquisition, published financials); company name disguised.
//   'fictional'     — internal decision with no public trace (collapsed retention,
//     internal pivot, etc.); fully fictional with realistic market context.
//   'public-record' — a real, named company using only its published facts
//     (filings, regulator documents, press); any invented figures are labelled
//     illustrative inside the case. Needs a legal read before publication.
// published: false hides a module from every UI until its legal read is recorded.

export type AcademicModuleSourceType = 'fictional' | 'disguised' | 'public-record';

export interface AcademicModule {
  module: string;          // "1.1"
  subject: string;         // canonical subject name for the subject number
  titleAr: string;
  titleEn: string;
  learningOutcome: string;
  decisionPoint: string;
  sourceType: AcademicModuleSourceType;
  slug: string;            // content file slug
  pdf: string;             // student case, English (public)
  arPdf: string;           // student case, Arabic (public)
  published: boolean;      // false = hidden until legal read recorded
}

export const ACADEMIC_MODULES: AcademicModule[] = [
  {
    module: "1.1",
    subject: "Entrepreneurship & Venture Building",
    titleAr: "من الفكرة إلى التحقق",
    titleEn: "From Idea to Validation",
    learningOutcome: "Problem-Solution Fit واقتصاديات الـ MVP",
    decisionPoint: "Pivot أو Persevere؟",
    sourceType: "fictional",
    slug: "1.1-from-idea-to-validation",
    pdf: "/case-studies/academic/academic-1-1-from-idea-to-validation-ar.pdf",
    arPdf: "/case-studies/academic/academic-1-1-from-idea-to-validation-ar.pdf",
    published: true,
  },
  {
    module: "1.2",
    subject: "Entrepreneurship & Venture Building",
    titleAr: "تصميم نموذج العمل",
    titleEn: "Business Model Design",
    learningOutcome: "Business Model Canvas وتحليل الإيرادات/التكاليف",
    decisionPoint: "أي قناة إيراد نعتمد؟",
    sourceType: "fictional",
    slug: "1.2-business-model-design",
    pdf: "/case-studies/academic/academic-1-2-business-model-design-ar.pdf",
    arPdf: "/case-studies/academic/academic-1-2-business-model-design-ar.pdf",
    published: true,
  },
  {
    module: "1.3",
    subject: "Entrepreneurship & Venture Building",
    titleAr: "تابي: تسعير الجولة القادمة",
    titleEn: "Tabby: Pricing the Next Round",
    learningOutcome: "قفزات التقييم بين الجولات، والتخفيف، والأسهم الجديدة مقابل بيع الأسهم القائمة، والقرار مع إفصاح محدود",
    decisionPoint: "أي عرض من ثلاثة عروض للجولة القادمة، وكم يكون منها أسهماً جديدة؟",
    sourceType: "public-record",
    slug: "1.3-tabby-valuation-path",
    pdf: "/case-studies/academic/academic-1-3-tabby-valuation-path-en.pdf",
    arPdf: "/case-studies/academic/academic-1-3-tabby-valuation-path-ar.pdf",
    published: false,
  },
  {
    module: "1.4",
    subject: "Entrepreneurship & Venture Building",
    titleAr: "أوبر وكريم 2019: نبيع الآن أم نواصل الجمع؟",
    titleEn: "Uber and Careem 2019: Sell Now or Keep Raising?",
    learningOutcome: "تقييم عرض استحواذ، وقيمة الأوراق القابلة للتحويل، ومقايضة السيطرة بالنمو",
    decisionPoint: "نقبل عرض أوبر أم نفاوض أم نواصل الجمع الاستثماري؟",
    sourceType: "public-record",
    slug: "1.4-uber-acquires-careem-2019",
    pdf: "/case-studies/academic/academic-1-4-uber-acquires-careem-2019-en.pdf",
    arPdf: "/case-studies/academic/academic-1-4-uber-acquires-careem-2019-ar.pdf",
    published: false,
  },
  {
    module: "2.1",
    subject: "Strategy",
    titleAr: "فلاي ناس: اكتتاب بـ 100 ضعف طلب",
    titleEn: "flynas: An IPO Oversubscribed Nearly 100 Times",
    learningOutcome: "تحليل التقييم عند الطرح، واستخدام المتحصلات، وجودة النمو",
    decisionPoint: "نشترك في الشريحة الأفرادية وبأي مبلغ؟",
    sourceType: "public-record",
    slug: "2.1-flynas-ipo-2025",
    pdf: "/case-studies/academic/academic-2-1-flynas-ipo-2025-en.pdf",
    arPdf: "/case-studies/academic/academic-2-1-flynas-ipo-2025-ar.pdf",
    published: false,
  },
  {
    module: "2.2",
    subject: "Strategy",
    titleAr: "الإسمنت السعودي: سوق ثابتة وحصص تتحرك",
    titleEn: "Saudi Cement: A Flat Market and Shifting Shares",
    learningOutcome: "الاستراتيجية في سوق سلعة فائضة العرض: خفض السعر والتصدير وقيد الطاقة",
    decisionPoint: "نخفض السعر المحلي، أم نصدّر جزءاً من الإنتاج، أم نثبّت السعر ونقبل خسارة الحجم؟",
    sourceType: "public-record",
    slug: "2.2-saudi-cement-oversupply-2024",
    pdf: "/case-studies/academic/academic-2-2-saudi-cement-oversupply-2024-en.pdf",
    arPdf: "/case-studies/academic/academic-2-2-saudi-cement-oversupply-2024-ar.pdf",
    published: false,
  },
  {
    module: "3.3",
    subject: "Finance",
    titleAr: "تسعير الاكتتاب الأكبر في التاريخ",
    titleEn: "Pricing the World's Largest IPO",
    learningOutcome: "التقييم بالمضاعفات وعائد التوزيعات، وقرار حجم الطرح والسعر",
    decisionPoint: "بأي سعر ونسبة طرح نُدرج؟",
    sourceType: "public-record",
    slug: "3.3-aramco-ipo-pricing",
    pdf: "/case-studies/academic/academic-3-3-aramco-ipo-pricing-en.pdf",
    arPdf: "/case-studies/academic/academic-3-3-aramco-ipo-pricing-ar.pdf",
    published: false,
  },
  {
    module: "3.4",
    subject: "Finance",
    titleAr: "مقاول ينتظر أن يُدفع له",
    titleEn: "A Contractor Waiting to Be Paid",
    learningOutcome: "فخ رأس المال العامل من تأخر مدفوعات الجهات الحكومية، والرافعة والتغطية، ومقارنة خيارات الهيكلة بمقدار استرداد المقرضين",
    decisionPoint: "نحوّل جزءاً من الدين إلى أسهم، أم ننفّذ على الضمانات، أم نمدّد وننتظر؟",
    sourceType: "fictional",
    slug: "3.4-contractor-debt-restructuring",
    pdf: "/case-studies/academic/academic-3-4-contractor-debt-restructuring-en.pdf",
    arPdf: "/case-studies/academic/academic-3-4-contractor-debt-restructuring-ar.pdf",
    published: true,
  },
  {
    module: "4.2",
    subject: "Marketing",
    titleAr: "بارنز: نكثّف في الداخل أم نخرج أولاً؟",
    titleEn: "Barn's: Densify at Home or Go Abroad First?",
    learningOutcome: "اقتصاديات وحدة الامتياز التجاري، والتآكل بين الفروع، وترتيب التوسع بين السوق الأم وأول سوق أجنبية",
    decisionPoint: "نضع المئة فرع القادمة في السوق المحلية، أم نفتح أول سوق أجنبية الآن؟",
    sourceType: "public-record",
    slug: "4.2-barns-expansion-sequence",
    pdf: "/case-studies/academic/academic-4-2-barns-expansion-sequence-en.pdf",
    arPdf: "/case-studies/academic/academic-4-2-barns-expansion-sequence-ar.pdf",
    published: false,
  },
  {
    module: "4.3",
    subject: "Marketing",
    titleAr: "تسلا 2023: حرب الأسعار والهامش",
    titleEn: "Tesla 2023: The Price Cuts and the Margin",
    learningOutcome: "اقتصاديات خفض السعر، ونقطة التعادل للحجم، والتسعير كاستراتيجية",
    decisionPoint: "نواصل خفض الأسعار في الربع الثاني أم نثبّتها أم نبحث عن أدوات غير سعرية؟",
    sourceType: "public-record",
    slug: "4.3-tesla-price-cuts-2023",
    pdf: "/case-studies/academic/academic-4-3-tesla-price-cuts-2023-en.pdf",
    arPdf: "/case-studies/academic/academic-4-3-tesla-price-cuts-2023-ar.pdf",
    published: false,
  },
  {
    module: "5.2",
    subject: "Operations & Supply Chain",
    titleAr: "سلسلة إمداد رشيقة وحلقة واحدة مخفية",
    titleEn: "A Lean Supply Chain and One Hidden Link",
    learningOutcome: "رؤية سلسلة الإمداد، والمصدر الوحيد، وكلفة المرونة مقابل الكفاءة",
    decisionPoint: "كيف نعيد تصميم الإمداد بعد الزلزال؟",
    sourceType: "public-record",
    slug: "5.2-toyota-2011-earthquake",
    pdf: "/case-studies/academic/academic-5-2-toyota-2011-earthquake-en.pdf",
    arPdf: "/case-studies/academic/academic-5-2-toyota-2011-earthquake-ar.pdf",
    published: false,
  },
  {
    module: "5.3",
    subject: "Operations & Supply Chain",
    titleAr: "بوينغ 737 ماكس: السرعة مقابل الجودة",
    titleEn: "Boeing 737 MAX: Rate Versus Quality",
    learningOutcome: "قرار معدل الإنتاج تحت سقف تفرضه الجهة المنظمة، والقيد في نظام متعدد المراحل، وربط الزيادة بشواهد الجودة",
    decisionPoint: "نرفع الإنتاج إلى 38 طائرة شهرياً في النصف الثاني 2024 كما أُعلن، أم نثبّت حتى تتحقق بوابات الجودة، أم نرفع محطة بمحطة؟",
    sourceType: "public-record",
    slug: "5.3-boeing-737-max-production-2024",
    pdf: "/case-studies/academic/academic-5-3-boeing-737-max-production-2024-en.pdf",
    arPdf: "/case-studies/academic/academic-5-3-boeing-737-max-production-2024-ar.pdf",
    published: false,
  },
  {
    module: "6.3",
    subject: "Leadership & Organizational Behavior",
    titleAr: "أوبر 2017: ثلاثة أشهر وأزمة تتراكم",
    titleEn: "Uber 2017: Three Months of an Accumulating Crisis",
    learningOutcome: "قيادة الأزمات، ومسؤولية مجلس الإدارة، وفصل الشخص عن النظام",
    decisionPoint: "كيف يتصرف المجلس مع توصيات التحقيق ومستقبل المؤسس في الإدارة؟",
    sourceType: "public-record",
    slug: "6.3-uber-2017-governance-crisis",
    pdf: "/case-studies/academic/academic-6-3-uber-2017-governance-crisis-en.pdf",
    arPdf: "/case-studies/academic/academic-6-3-uber-2017-governance-crisis-ar.pdf",
    published: false,
  },
  {
    module: "6.4",
    subject: "Leadership & Organizational Behavior",
    titleAr: "ديزني: خلافة تراجع عنها مجلس الإدارة",
    titleEn: "Disney: A Succession That Went Back",
    learningOutcome: "تصميم خلافة الرئيس التنفيذي، وتأثير بقاء الرئيس السابق رئيساً تنفيذياً للمجلس، وخيارات المجلس حين لا ينجح الخليفة المختار",
    decisionPoint: "نُبقي الرئيس التنفيذي بشروط، أم نستبدله من الداخل، أم نعيد سلفه، أم نبحث من الخارج؟",
    sourceType: "public-record",
    slug: "6.4-disney-succession-2022",
    pdf: "/case-studies/academic/academic-6-4-disney-succession-2022-en.pdf",
    arPdf: "/case-studies/academic/academic-6-4-disney-succession-2022-ar.pdf",
    published: false,
  },
  {
    module: "7.1",
    subject: "Negotiation",
    titleAr: "أوبك+ أبريل 2020: من يملك نقطة الأساس يملك الصفقة",
    titleEn: "OPEC+ April 2020: Whoever Sets the Baseline Shapes the Deal",
    learningOutcome: "نقطة الأساس كأداة تفاوض، وهيكلة الالتزامات المرحلية، والفرق بين الخفض المعلن والخفض الفعلي",
    decisionPoint: "نقبل صيغة الاتفاق أم نطلب إعادة فتح نقطة الأساس؟",
    sourceType: "public-record",
    slug: "7.1-opec-plus-april-2020",
    pdf: "/case-studies/academic/academic-7-1-opec-plus-april-2020-en.pdf",
    arPdf: "/case-studies/academic/academic-7-1-opec-plus-april-2020-ar.pdf",
    published: false,
  },
  {
    module: "7.2",
    subject: "Negotiation",
    titleAr: "أبل وكوالكوم 2019: التفاوض وقت المحاكمة",
    titleEn: "Apple and Qualcomm 2019: Negotiating While the Trial Runs",
    learningOutcome: "البديل الأفضل للاتفاق (BATNA)، والتفاوض تحت ضغط موعد، وتقدير القيمة المتوقعة للتقاضي",
    decisionPoint: "نسوّي الآن أم نواصل المحاكمة؟ وما أعلى مبلغ نقبله؟",
    sourceType: "public-record",
    slug: "7.2-apple-qualcomm-2019",
    pdf: "/case-studies/academic/academic-7-2-apple-qualcomm-2019-en.pdf",
    arPdf: "/case-studies/academic/academic-7-2-apple-qualcomm-2019-ar.pdf",
    published: false,
  },
  {
    module: "8.1",
    subject: "Business Analytics",
    titleAr: "زيلو أوفرز: نموذج توقع كبر أسرع من قياس خطئه",
    titleEn: "Zillow Offers: A Forecasting Model That Scaled Faster Than Its Error Could Be Measured",
    learningOutcome: "مخاطر النماذج التنبؤية، وقياس الخطأ قبل التوسع، وقواعد الإيقاف",
    decisionPoint: "نواصل حجم الشراء الحالي أم نوقف الشراء مؤقتاً أم ننهي النشاط؟",
    sourceType: "public-record",
    slug: "8.1-zillow-offers-2021",
    pdf: "/case-studies/academic/academic-8-1-zillow-offers-2021-en.pdf",
    arPdf: "/case-studies/academic/academic-8-1-zillow-offers-2021-ar.pdf",
    published: false,
  },
  {
    module: "8.3",
    subject: "Business Analytics",
    titleAr: "مؤشر جوجل للإنفلونزا: حين يخطئ البيانات الضخمة",
    titleEn: "Google Flu Trends: When Big Data Gets It Wrong",
    learningOutcome: "حدود البيانات الضخمة، وتغيّر النماذج مع تغيّر السلوك، وتصميم اختبار لنموذج تنبؤي",
    decisionPoint: "نبقي المؤشر كما هو أم نعيد معايرته أم ندمجه مع بيانات المراكز الصحية أم نوقفه؟",
    sourceType: "public-record",
    slug: "8.3-google-flu-trends-2013",
    pdf: "/case-studies/academic/academic-8-3-google-flu-trends-2013-en.pdf",
    arPdf: "/case-studies/academic/academic-8-3-google-flu-trends-2013-ar.pdf",
    published: false,
  },
  {
    module: "9.1",
    subject: "Accounting",
    titleAr: "الفرع الثاني: نقطة التعادل وحدودها",
    titleEn: "The Second Branch: Break-Even and Its Limits",
    learningOutcome: "هامش المساهمة، وحجم التعادل وإيراده، والطاقة، والرافعة التشغيلية، واختبار الخطة أمام الطاقة",
    decisionPoint: "نفتح فرعاً ثانياً، أم نمدّد ساعات الفرع الأول، أم نرفع الأسعار؟",
    sourceType: "fictional",
    slug: "9.1-clinic-break-even",
    pdf: "/case-studies/academic/academic-9-1-clinic-break-even-en.pdf",
    arPdf: "/case-studies/academic/academic-9-1-clinic-break-even-ar.pdf",
    published: true,
  },
  {
    module: "9.3",
    subject: "Accounting",
    titleAr: "ذمم شركات التأمين والخسائر الائتمانية المتوقعة",
    titleEn: "Insurer Receivables and Expected Credit Losses",
    learningOutcome: "مصفوفة المخصصات (IFRS 9)، وتحليل أعمار الذمم، وتقدير الحساسية",
    decisionPoint: "هل مخصص الخسائر الائتمانية كافٍ؟",
    sourceType: "public-record",
    slug: "9.3-hospital-receivables-ecl",
    pdf: "/case-studies/academic/academic-9-3-hospital-receivables-ecl-en.pdf",
    arPdf: "/case-studies/academic/academic-9-3-hospital-receivables-ecl-ar.pdf",
    published: false,
  },
  {
    module: "10.1",
    subject: "Business Ethics & Governance",
    titleAr: "إكسون وإنجن رقم 1: حين يربح صاحب 0.02% ثلاثة مقاعد",
    titleEn: "Exxon and Engine No. 1: How a 0.02% Holder Won Three Board Seats",
    learningOutcome: "حوكمة الشركات، ودور كبار المستثمرين ومستشاري التصويت، وكيف يُحكم على أداء إدارة",
    decisionPoint: "كيف نصوّت على مرشحي المساهم الناشط؟",
    sourceType: "public-record",
    slug: "10.1-exxon-engine-no-1-2021",
    pdf: "/case-studies/academic/academic-10-1-exxon-engine-no-1-2021-en.pdf",
    arPdf: "/case-studies/academic/academic-10-1-exxon-engine-no-1-2021-ar.pdf",
    published: false,
  },
  {
    module: "10.2",
    subject: "Business Ethics & Governance",
    titleAr: "ويلز فارغو: حين تصبح أهداف المبيعات هي المشكلة",
    titleEn: "Wells Fargo: When Sales Targets Become the Problem",
    learningOutcome: "تصميم الحوافز، وفشل التصعيد، ودور مجلس الإدارة في السلوك المؤسسي",
    decisionPoint: "ما الذي نغيّره أولاً في نظام الحوافز والرقابة والتصعيد؟",
    sourceType: "public-record",
    slug: "10.2-wells-fargo-sales-practices",
    pdf: "/case-studies/academic/academic-10-2-wells-fargo-sales-practices-en.pdf",
    arPdf: "/case-studies/academic/academic-10-2-wells-fargo-sales-practices-ar.pdf",
    published: false,
  },
  {
    module: "11.2",
    subject: "Economics for Managers",
    titleAr: "رسم العمالة الوافدة: تكلفة ثابتة للرأس",
    titleEn: "The Expatriate Levy: A Fixed Cost per Head",
    learningOutcome: "هيكل التكلفة، والإحلال بين أنواع العمالة، وعبء الرسم",
    decisionPoint: "نمتصّ الرسم أم نرفع الأسعار أم نستبدل العمالة أم نستثمر في المعدات؟",
    sourceType: "fictional",
    slug: "11.2-expat-levy-2018",
    pdf: "/case-studies/academic/academic-11-2-expat-levy-2018-en.pdf",
    arPdf: "/case-studies/academic/academic-11-2-expat-levy-2018-ar.pdf",
    published: true,
  },
  {
    module: "11.3",
    subject: "Economics for Managers",
    titleAr: "من يدفع الضريبة؟ ضريبة القيمة المضافة 15%",
    titleEn: "Who Pays the Tax? The Move to 15% VAT",
    learningOutcome: "العبء الضريبي ومرونة الطلب وتمرير السعر",
    decisionPoint: "نمرّر الزيادة للعميل أم نتحمّلها؟",
    sourceType: "fictional",
    slug: "11.3-saudi-vat-2020",
    pdf: "/case-studies/academic/academic-11-3-saudi-vat-2020-en.pdf",
    arPdf: "/case-studies/academic/academic-11-3-saudi-vat-2020-ar.pdf",
    published: true,
  },
];

export const PUBLISHED_ACADEMIC_MODULES = ACADEMIC_MODULES.filter((m) => m.published);
export const TOTAL_ACADEMIC_MODULES = ACADEMIC_MODULES.length;
