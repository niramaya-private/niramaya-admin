# niramaya-admin

Admin and management console for Niramaya, a clinic platform built as a capstone project at TIET Patiala (CPG 2026-28). Clinic administrators use it to manage staff, approvals, devices, patients' privacy and the audit trail. It is a thin client: it holds no clinical logic and no secrets, and every decision is made by the API.

## How it fits with the other repos

All repos live under [github.com/niramaya-private](https://github.com/niramaya-private).

| Repo | Role |
|---|---|
| niramaya-api | Backend and system of record (FastAPI, Postgres with pgvector, Neo4j) |
| niramaya-web | Doctor dashboard (Next.js) |
| niramaya-admin | This repo: admin console |
| niramaya-ios | Patient app (SwiftUI, HealthKit) |
| niramaya-bot | Telegram patient bot (TypeScript, grammY) |
| niramaya-firmware | Desk device firmware and simulator (ESP32-S3, PlatformIO) |
| niramaya-infra | AWS infrastructure (Terraform, one EC2 host, docker compose) |

The console talks only to niramaya-api, always under the `/api` prefix. Next.js rewrites `/api/*` to the API without stripping the prefix (devices sign the full path), so the browser sees a single origin and there is no CORS. On AWS the reverse proxy sends `/api` straight to the API and everything else to this console.

## Stack

Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS 3, TanStack Query, TanStack Table and Virtual, Radix primitives, class-variance-authority, Dicebear avatars, `qrcode`. Package manager is pnpm. The production image is a Next.js standalone build on Node 22.

## Features

- Sign in with an emailed one-time code, then an authenticator (TOTP) code. First sign in shows a QR code to enrol an authenticator app. The API issues an `mfa` token that only admin routes accept.
- Overview dashboard.
- Approvals: a second admin approves risky actions.
- Staff: create, edit, deactivate, sign out everywhere, reset authenticator. Staff detail pages.
- Departments, plus doctor weekly schedules and leave, which decide the appointment slots patients see.
- Patients: masked directory, reveal with a stated reason.
- Desk devices: register, issue a new secret, revoke.
- Reports: appointments, footfall, consult duration, devices, AI review.
- Audit trail: sealed hash chain, verification, CSV export.
- Break-glass access review.
- Consents and privacy requests.
- Drug data coverage and lookup.
- Safety rules (read only). Every rule shows as Draft until a clinician reviews it, and the review action stays disabled until the API supports it.
- Settings (clinic, security, second review of procedures) and a System status page.
- Command palette (Ctrl or Cmd K), `g` then a letter to jump to a page, `?` for shortcuts.
- Light theme only. English and Hindi catalogues in `src/i18n` (Hindi is machine drafted and covers the shell, login and page titles; the rest falls back to English).

Security behaviour: tokens live in `sessionStorage` only (cleared when the tab closes, on sign out and after 20 idle minutes), the camera websocket sends its token as the first message rather than in the URL, and a strict CSP, `X-Frame-Options: DENY`, `no-store` caching and `noindex` headers are set in `next.config.mjs`.

## Setup and run

Requirements: Node 22, pnpm, and a running niramaya-api (default `http://localhost:8000`).

```
pnpm install
pnpm dev        # http://localhost:3001
pnpm lint
pnpm build && pnpm start
```

Start the API stack first: `cd ../niramaya-api && docker compose up -d && docker compose exec api python -m scripts.seed`. Admin accounts come from the seed data. In demo mode the API may return the one-time code so it is filled in for you.

Container:

```
docker buildx build --platform linux/arm64,linux/amd64 -t niramaya-admin .
```

The image serves on port 3001 and has a health check at `/healthz`, which answers without the API.

### Configuration

The console reads no secrets. Database, JWT, field-encryption and provider keys live only in the API (locally in its `.env`, on AWS in SSM Parameter Store). Never commit a `.env` file. When you set up the API, generate its secrets yourself, for example with `openssl rand -hex 32`, and never reuse a development default. This repo contains no `.env.example`, compose file or default secret, and a gitleaks scan of its history found nothing.

| Variable | When | Purpose |
|---|---|---|
| `API_URL` | build | Upstream of the `/api` rewrite. Default `http://localhost:8000`; in Docker `http://api:8000`. Unused on AWS, where the proxy routes `/api`. |
| `NEXT_PUBLIC_WS_URL` | build, optional | Overrides the camera websocket origin. Unset means same origin as the page. |
| `NEXT_DIST_DIR` | build and start, optional | Build folder (default `.next`). |
| `PORT`, `HOSTNAME` | runtime | `3001` and `0.0.0.0` in the image. |

Any proxy in front must pass `/api` (including websocket upgrades on `/api/admin/camera/*`) to the API without stripping the prefix, and terminate TLS.

## Project structure

```
src/app/            Routes: login, (app)/ pages (approvals, audit, staff, devices, ...), healthz
src/components/     app/ (data table, shell, shortcuts, primitives), login/, shadcn/, art/
src/i18n/           en.json, hi.json, provider
src/lib/            API client, types, data hooks, URL state, utilities
public/             Static assets
Dockerfile          Multi-stage standalone image
next.config.mjs     /api rewrite, security headers
```

## Team and license

Team: Om Rajpal, Jasvin Taneja, Dhruv Gupta, Mudrika Kumawat, Jasleen Kaur. Mentor: Dr. Payal Mittal. Thapar Institute of Engineering and Technology, Patiala, CPG 2026-28.

No open-source license has been granted; all rights reserved by the authors.

---

Niramaya is decision support only and uses synthetic data only. It is not a medical device.
