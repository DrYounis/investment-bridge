import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  // Silence Turbopack workspace-root warning
  turbopack: {
    root: '.',
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },

  // Headless Chromium for the «رسالة إنجاز» PDF (lib/progress/pdf.ts): keep it out of the bundle
  // and ship its compressed binary with the functions that send progress notices.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer'],
  outputFileTracingIncludes: {
    '/api/cron/progress-notices': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/api/admin/attendance': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/meetings/passport': ['./node_modules/@sparticuz/chromium/bin/**'],
    '/admin/passport': ['./node_modules/@sparticuz/chromium/bin/**'],
  },

  // Request size limits for server actions
  experimental: {
    serverActions: {
      bodySizeLimit: "1mb",
    },
  },

  // Disable the x-powered-by header
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self), interest-cohort=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "img-src 'self' https://images.unsplash.com data: blob:",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.resend.com https://*.ingest.sentry.io https://api.anthropic.com",
              "frame-ancestors 'none'",
              "frame-src 'none'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

const sentryWebpackPluginOptions = {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
};

export default withSentryConfig(nextConfig, sentryWebpackPluginOptions);
