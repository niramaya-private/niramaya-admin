# niramaya-admin

Admin and management console for the Niramaya clinic platform. Decision support only, synthetic data only.

Part of the Niramaya capstone. Next.js 15 (App Router), React 18, TypeScript, Tailwind 3 on the same design identity as the doctor web app (pine green, mint, paper, Fraunces titles; tokens in `src/app/tokens.css`, preset in `tailwind.preset.js`). Talks to niramaya-api under `/api` through a rewrite, like production.

## Run
```
pnpm install
pnpm dev            # http://localhost:3001, needs the API on :8000 (API_URL to change)
```
API stack: `cd ../niramaya-api && docker compose up -d && docker compose exec api python -m scripts.seed`.

## Sign in
Admins are the plus addresses of the team (`orajpal_be23+admin@thapar.edu` and so on). Step 1 is the email and a one time code (emailed, or filled in for you when the API returns it in demo mode). The mockup's password step is not built because the API has no admin password. First sign in shows a QR code to scan with an authenticator app (Google Authenticator, Authy, 1Password) and asks for the 6 digit code. After that every sign in asks for the code. A session ends after 20 idle minutes, or when the tab closes.

## What is in it
Overview, Approvals (a second admin approves risky actions), Staff (create, edit, deactivate, sign out everywhere, reset authenticator), Departments, doctor weekly schedules and leave (these decide which appointment slots patients see), Patients (masked directory, reveal with a reason), Desk devices (register, new secret, revoke), Reports, Audit trail (sealed hash chain, verify, CSV export), Break-glass review, Consents, Settings, System. A command palette opens with Ctrl or Cmd K, `g` then a letter jumps to a page, `?` lists the shortcuts. The console is light only. Safety rules (Trust and safety) lists the procedure rules read only: every rule is Draft because no clinician has reviewed it, and the review action is disabled until the API supports it.

## Configuration
The console holds no secrets: every secret (database, JWT, field key, provider keys) lives in the API and in SSM. The names below are the same as everywhere else.

| Name | Where | What |
|---|---|---|
| `API_URL` | build argument and env at build | Upstream of the `/api` rewrite (default `http://localhost:8000`, in Docker `http://api:8000`). The prefix is kept, devices sign the full path. Behind Caddy on AWS `/api` never reaches the console, so it is unused there. |
| `NEXT_PUBLIC_WS_URL` | build, optional | Overrides the camera websocket origin. Unset means the same origin as the page (`wss://` on https), which is what production wants. |
| `NEXT_DIST_DIR` | build and start, optional | Build folder (default `.next`), lets `next build` run beside a dev server. |
| `PORT`, `HOSTNAME` | runtime | `3001` and `0.0.0.0` in the image. |

The proxy in front must send `/api` (including websocket upgrades on `/api/admin/camera/*`) to the API without stripping the prefix, and everything else to the console. TLS ends at the proxy, which should add `Strict-Transport-Security` (the app sends it too in production). Health path for the container and the load balancer: `/healthz` (answers without the API). `robots.txt` disallows everything and every response carries `X-Robots-Tag: noindex`.

Production check: `NEXT_DIST_DIR=.next-prod pnpm build && NEXT_DIST_DIR=.next-prod pnpm exec next start -p 3002`. Image: `docker buildx build --platform linux/arm64,linux/amd64 -t niramaya-admin .`

## Security notes
- Sign in is the emailed code then an authenticator code; the API issues an `mfa` token that only the admin routes accept. Server side everything is admin only with a 403 `FORBIDDEN` for other roles, `MFA_REQUIRED` for a token without the authenticator step and 401 `AUTH_REQUIRED` without a token.
- Tokens live in `sessionStorage` (cleared when the tab closes, on sign out and after 20 idle minutes), never in a cookie or `localStorage`. The access token is short lived and refreshed once at a time. The page has a strict CSP (no third party origin, no eval, no framing), which limits what injected script could do with them.
- The camera websocket sends the token as its first message, not in the URL, so it does not land in proxy logs.
- Rate limits on the one time code and the authenticator code are the API defaults (`OTP_MAX_PER_HOUR` is raised only in the local `.env`).

## Notes
Text lives in `src/i18n/en.json` and `src/i18n/hi.json` (Hindi is machine drafted and covers the shell, login and page titles, the rest falls back to English; adding a language is adding a catalogue and an entry in `LANGUAGES`). Container: `docker build -t niramaya-admin .`, serves on 3001.
