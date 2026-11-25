import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// /api/* goes to the backend, so the browser only ever talks to one origin (no CORS), as on AWS behind Caddy.
// The proxy does not strip the prefix: devices sign the full path.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

// Nothing in this app is meant to be shown inside another site's frame. Both the legacy header and
// the CSP directive that replaced it are sent, so older browsers are covered too.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "no-store" },
];

/** @type {import('next').NextConfig} */
export default {
  // The one place the version is written is package.json.
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
  output: "standalone",
  // Lint runs as its own script (`pnpm lint`); the build leaves it out.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};
