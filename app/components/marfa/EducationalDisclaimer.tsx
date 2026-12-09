import React from 'react';

/** Standard disclaimer shown under the case-study schedule. Same wording as the PDFs
 *  (scripts/generate_academic_module_pdfs.py → DISCLAIMER["ar"]). */
export default function EducationalDisclaimer() {
    return (
        <aside
            aria-label="إخلاء مسؤولية"
            className="max-w-4xl mx-auto border-t border-[#e3d9b8] pt-4 text-xs text-[#64748b] leading-relaxed text-center"
        >
            <span className="font-bold text-[#0a0f1e]">إخلاء مسؤولية: </span>
            هذه المادة لأغراض تعليمية فقط، وليست توصية أو نصيحة استثمارية أو مالية أو قانونية، ولا دعوة لشراء أي ورقة
            مالية أو بيعها أو الاحتفاظ بها. مرفأ جهة مستقلة لا تربطها أي علاقة أو شراكة أو تمثيل بالشركات المذكورة،
            وأسماء الشركات وعلاماتها ملك لأصحابها. المعلومات مأخوذة من مصادر منشورة حتى تاريخ إعداد المادة وقد لا تكون
            محدّثة؛ تحقّق من المصادر الأصلية قبل أي قرار.
        </aside>
    );
}
