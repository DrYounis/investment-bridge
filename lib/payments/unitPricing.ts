// Paid-unit pricing. Single source for the client card, the Paymob intention and fulfilment checks.
// Framework-neutral: safe to import from client and server.

export const UNIT_PRICE_SAR = 1000;
export const FULL_PATH_PRICE_SAR = 7500;
export const VAT_RATE = 0.15;
export const UNIT_COUNT = 10;

export interface UnitQuote {
    units: number[];
    baseSar: number;
    vatSar: number;
    totalSar: number;
    totalHalalas: number;
    /** True when the full-path cap applied. */
    capped: boolean;
}

/** Normalise a unit list: integers 1–10, unique, sorted. */
export function cleanUnits(input: unknown): number[] {
    if (!Array.isArray(input)) return [];
    const set = new Set<number>();
    for (const v of input) {
        const n = Number(v);
        if (Number.isInteger(n) && n >= 1 && n <= UNIT_COUNT) set.add(n);
    }
    return [...set].sort((a, b) => a - b);
}

/** Price depends only on how many units are bought at once: 1,000 SAR each, capped at the full-path price, plus 15% VAT. */
export function quoteUnits(units: number[]): UnitQuote {
    const list = cleanUnits(units);
    const raw = list.length * UNIT_PRICE_SAR;
    const baseSar = Math.min(raw, FULL_PATH_PRICE_SAR);
    const vatHalalas = Math.round(baseSar * 100 * VAT_RATE);
    const totalHalalas = baseSar * 100 + vatHalalas;
    return { units: list, baseSar, vatSar: vatHalalas / 100, totalSar: totalHalalas / 100, totalHalalas, capped: raw > baseSar };
}
