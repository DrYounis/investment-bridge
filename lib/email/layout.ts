// Shared, mobile-first email layout for every Marfa email.
//
// Email clients ignore most modern CSS, so this uses the conservative pattern that holds up in
// Gmail (app + web), Apple Mail, Outlook and Samsung Mail:
//   - viewport meta + a fluid 100% table capped at 600px (never a fixed 600px width)
//   - inline styles for the base look, plus a <style> block whose @media rules tighten padding,
//     enlarge text and stack two-column rows on phones (Gmail and Apple Mail honour these)
//   - 16px body text, 44px-tall buttons, generous line height for Arabic
//
// Colours are the 7 design tokens only.

export const C = {
    navy: '#0a0f1e',
    gold: '#c9a84c',
    paper: '#faf8f2',
    sand: '#e3d9b8',
    slate: '#64748b',
    bronze: '#8a6d1f',
    white: 'white',
} as const;

const FONT = "Cairo,'Segoe UI',Tahoma,sans-serif";

export const esc = (s: unknown) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const RESPONSIVE_CSS = `
body{margin:0!important;padding:0!important;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table{border-collapse:collapse}
img{border:0;max-width:100%;height:auto}
a{color:${C.bronze}}
@media only screen and (max-width:620px){
  .m-outer{padding:0!important}
  .m-container{width:100%!important;max-width:100%!important;border-radius:0!important;border-left:0!important;border-right:0!important}
  .m-pad{padding:22px 18px!important}
  .m-head{padding:22px 18px!important}
  .m-h1{font-size:22px!important;line-height:1.4!important}
  .m-h2{font-size:19px!important}
  .m-text{font-size:16px!important;line-height:1.85!important}
  .m-stack,.m-stack tbody,.m-stack tr,.m-stack td{display:block!important;width:100%!important;box-sizing:border-box}
  .m-stack .m-label{padding:10px 0 0!important}
  .m-stack .m-value{padding:2px 0 10px!important;border-bottom:1px solid ${C.sand}}
  .m-btn a{display:block!important;width:100%!important;box-sizing:border-box}
  .m-hide{display:none!important}
  .m-card{padding:16px!important}
}`;

export interface ShellOptions {
    /** Shown in the inbox list next to the subject. */
    preheader?: string;
    /** Big title inside the navy header band. */
    title: string;
    /** Small line under the title. */
    subtitle?: string;
    /** Inner HTML (already escaped where needed). Build it with the helpers below. */
    body: string;
    /** Extra footer HTML (e.g. an unsubscribe link). */
    footer?: string;
}

/** A complete, mobile-friendly HTML email document. */
export function emailShell({ preheader = '', title, subtitle, body, footer = '' }: ShellOptions): string {
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
<style>${RESPONSIVE_CSS}</style>
</head>
<body dir="rtl" style="margin:0;padding:0;background:${C.paper};font-family:${FONT};color:${C.navy};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(preheader)}&#8199;&#65279;&zwnj;&#8199;&#65279;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper};">
<tr><td class="m-outer" align="center" style="padding:24px 12px;">
  <table role="presentation" class="m-container" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${C.white};border:1px solid ${C.sand};border-radius:18px;overflow:hidden;">
    <tr><td class="m-head" dir="rtl" style="background:${C.navy};padding:26px 28px;text-align:right;border-bottom:3px solid ${C.gold};">
      <div style="font-family:${FONT};color:${C.gold};font-size:13px;font-weight:700;letter-spacing:.3px;">⚓ مرفأ</div>
      <div class="m-h1" style="font-family:${FONT};color:${C.white};font-size:24px;font-weight:800;line-height:1.45;margin-top:6px;">${esc(title)}</div>
      ${subtitle ? `<div style="font-family:${FONT};color:${C.sand};font-size:14px;line-height:1.6;margin-top:4px;">${esc(subtitle)}</div>` : ''}
    </td></tr>
    <tr><td class="m-pad" dir="rtl" style="padding:28px;text-align:right;font-family:${FONT};font-size:16px;line-height:1.8;color:${C.navy};">
      ${body}
    </td></tr>
    <tr><td class="m-pad" dir="rtl" style="padding:18px 28px 24px;text-align:right;border-top:1px solid ${C.sand};font-family:${FONT};font-size:13px;line-height:1.7;color:${C.slate};">
      ${footer}${footer ? '<br>' : ''}مرفأ · مجتمع تعلّم جماعي · <a href="https://www.marfa.sa" style="color:${C.slate};">marfa.sa</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

/* ── Building blocks (return HTML strings; pass already-escaped or trusted HTML) ── */

export const p = (html: string, opts: { muted?: boolean; size?: number } = {}) =>
    `<p class="m-text" style="margin:0 0 14px;font-size:${opts.size ?? 16}px;line-height:1.85;color:${opts.muted ? C.slate : C.navy};">${html}</p>`;

export const h2 = (html: string) =>
    `<h2 class="m-h2" style="margin:22px 0 10px;font-size:19px;line-height:1.5;font-weight:800;color:${C.navy};">${html}</h2>`;

/** Highlighted box (gold border on paper). */
export const card = (html: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;"><tr><td class="m-card" style="background:${C.paper};border:1px solid ${C.gold};border-radius:14px;padding:18px 20px;">${html}</td></tr></table>`;

/** Callout with a gold bar on the right. */
export const callout = (html: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;"><tr><td style="background:${C.paper};border-right:4px solid ${C.gold};padding:12px 16px;font-size:16px;line-height:1.8;">${html}</td></tr></table>`;

/** Full-width-on-mobile button. */
export const button = (href: string, label: string, opts: { dark?: boolean } = {}) =>
    `<table role="presentation" class="m-btn" cellpadding="0" cellspacing="0" style="margin:18px 0;"><tr><td style="border-radius:12px;background:${opts.dark ? C.navy : C.gold};">
<a href="${esc(href)}" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:16px;font-weight:800;line-height:1.2;color:${opts.dark ? C.white : C.navy};text-decoration:none;border-radius:12px;text-align:center;">${esc(label)}</a>
</td></tr></table>`;

/** Label/value rows that sit side by side on desktop and stack on phones. Values are HTML. */
export const rows = (items: [label: string, valueHtml: string][]) =>
    `<table role="presentation" class="m-stack" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0;">${items
        .map(
            ([label, value]) =>
                `<tr><td class="m-label" style="padding:10px 0 10px 12px;width:120px;vertical-align:top;font-size:14px;font-weight:700;color:${C.slate};white-space:nowrap;">${esc(label)}</td><td class="m-value" style="padding:10px 0;vertical-align:top;font-size:16px;line-height:1.7;color:${C.navy};border-bottom:1px solid ${C.sand};">${value}</td></tr>`,
        )
        .join('')}</table>`;

/** Big number / stat line. */
export const stat = (value: string, label: string) =>
    `<div style="margin:6px 0 12px;"><div style="font-size:34px;font-weight:900;color:${C.gold};line-height:1.2;" dir="ltr">${esc(value)}</div><div style="font-size:14px;color:${C.slate};">${esc(label)}</div></div>`;

/** A tappable list item (e.g. a news link or a case). */
export const linkItem = (href: string, titleHtml: string, metaHtml = '') =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;"><tr><td style="background:${C.paper};border:1px solid ${C.sand};border-radius:12px;padding:14px 16px;">
<a href="${esc(href)}" style="text-decoration:none;color:${C.navy};font-size:16px;font-weight:700;line-height:1.6;display:block;">${titleHtml}</a>${metaHtml ? `<div style="font-size:13px;color:${C.slate};margin-top:4px;line-height:1.6;">${metaHtml}</div>` : ''}
</td></tr></table>`;

export const divider = () => `<div style="height:1px;background:${C.sand};margin:20px 0;line-height:1px;font-size:1px;">&nbsp;</div>`;
