"use client";

export default function PrintButton({ label }: { label: string }) {
    return (
        <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden rounded-full px-5 py-2 text-sm font-bold bg-[#c9a84c] text-[#0a0f1e] hover:bg-[#8a6d1f] hover:text-[#faf8f2]"
        >
            {label}
        </button>
    );
}
