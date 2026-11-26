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

## Notes
Text lives in `src/i18n/en.json` and `src/i18n/hi.json` (Hindi is machine drafted and covers the shell, login and page titles, the rest falls back to English; adding a language is adding a catalogue and an entry in `LANGUAGES`). Container: `docker build -t niramaya-admin .`, serves on 3001.
