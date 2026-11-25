# niramaya-admin

Admin and management console: staff, schedules, approvals, break-glass review, audit trail, desk devices, reports, settings. Admins sign in with a one time code and an authenticator app (TOTP).

Follow the workspace rules in ../CLAUDE.md and the skills in ../.claude/skills. Key ones for this repo: web-feature, verify-e2e, i18n.
No automated tests: verify by running the feature. No em dashes anywhere. Thin client: the API decides, this app only shows and asks.
Admins never see clinical content. Names and contacts are masked until revealed with a reason.
