import 'server-only';
import type { MemberProgress } from './compute';

/** Render the «رسالة إنجاز» to a PDF buffer with headless Chromium. Returns null on any failure
 *  (the email then carries only the link to the printable page). */
export async function renderLetterPdf(p: MemberProgress, issuedAt: Date): Promise<Buffer | null> {
    try {
        const [{ renderToStaticMarkup }, React, { default: ProgressLetter, LETTER_CSS }] = await Promise.all([
            import('react-dom/server'),
            import('react'),
            import('@/app/components/marfa/ProgressLetter'),
        ]);
        const body = renderToStaticMarkup(React.createElement(ProgressLetter, { p, issuedAt }));
        const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=block" rel="stylesheet">
<style>html,body{margin:0;padding:0}${LETTER_CSS}</style></head><body>${body}</body></html>`;

        const puppeteer = (await import('puppeteer')).default;
        let executablePath: string;
        let args: string[] = [];
        if (process.env.VERCEL && process.platform === 'linux') {
            const chromium = (await import('@sparticuz/chromium')).default;
            executablePath = await chromium.executablePath();
            args = chromium.args;
        } else {
            executablePath = await puppeteer.executablePath();
        }
        const browser = await puppeteer.launch({ executablePath, args, headless: true });
        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: 'load', timeout: 20000 });
            await page.evaluate(() => document.fonts.ready);
            const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
            return Buffer.from(pdf);
        } finally {
            await browser.close();
        }
    } catch (e) {
        console.error('[Progress] PDF render failed', e instanceof Error ? e.message : e);
        return null;
    }
}
