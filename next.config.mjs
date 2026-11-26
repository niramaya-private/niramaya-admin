import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// /api/* goes to the backend, so the browser only ever talks to one origin (no CORS), as on AWS behind Caddy.
// The proxy does not strip the prefix: devices sign the full path.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const PROD = process.env.NODE_ENV === "production";

// Nothing in this app is meant to be shown inside another site's frame. Both the legacy header and
// the CSP directive that replaced it are sent, so older browsers are covered too.
// The CSP is strict in production. Next needs inline bootstrap scripts, so script-src keeps 'unsafe-inline' (no nonce build);
// there is no eval, no third party origin, no object and no other site may frame or submit to us. The dev server needs eval for hot reload.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${PROD ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${PROD ? "" : " ws: wss:"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  // Only honoured over https, so the TLS proxy (Caddy) is where it matters; sending it here too is harmless over plain http.
  ...(PROD ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

/** @type {import('next').NextConfig} */
export default {
  // The one place the version is written is package.json.
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
  output: "standalone",
  // Lets a production build run beside a dev server without touching its .next folder (default unchanged).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  devIndicators: false,
  // Lint runs as its own script (`pnpm lint`); the build leaves it out.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Pages and API answers are never cached by a browser or a proxy. Hashed build assets keep Next's own long cache.
      { source: "/((?!_next/static|_next/image).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};
