# niramaya-admin

Admin and management console for the Niramaya clinic platform. Decision support only, synthetic data only.

Part of the Niramaya capstone. Next.js (App Router), TypeScript, Tailwind 4. Talks to niramaya-api under `/api` through a rewrite, like production.

## Run
```
pnpm install
pnpm dev            # http://localhost:3001, needs the API on :8000 (API_URL to change)
```
API stack: `cd ../niramaya-api && docker compose up -d && docker compose exec api python -m scripts.seed`.

## Sign in
Seeded admins are `admin@niramaya.demo` and `admin2@niramaya.demo`. Step 1 is a one time code (filled in for you in demo mode). First sign in shows a QR code to scan with an authenticator app (Google Authenticator, Authy, 1Password) and asks for the 6 digit code. After that every sign in asks for the code. A session ends after 20 idle minutes, or when the tab closes.

## What is in it
Overview, Approvals (a second admin approves risky actions), Staff (create, edit, deactivate, sign out everywhere, reset authenticator), Departments, doctor weekly schedules and leave (these decide which appointment slots patients see), Patients (masked directory, reveal with a reason), Desk devices (register, new secret, revoke), Reports, Audit trail (sealed hash chain, verify, CSV export), Break-glass review, Consents, Settings, System. A command palette opens with Ctrl or Cmd K, dark mode follows the system.

## Notes
Text lives in `src/i18n/en.json` (English only for now, adding a language is adding a catalogue). Container: `docker build -t niramaya-admin .`, serves on 3001.
