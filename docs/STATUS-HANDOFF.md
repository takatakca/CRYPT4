# CRYPT4 — Status / handoff

**Updated:** 2026-12-05 ~23:00 (Montréal)  
**Maintainer note:** Taktak  
**Repository:** https://github.com/takatakca/CRYPT4  
**Branch:** main  
**Verified HEAD:** `efa0652da9eb85b1212c66a31c74d10cb31840a6`

## Verified baseline

- PR #9 (`fix/node-session-cookies`) is merged into main. Merge commit: `efa0652`; underlying fix: `0e8f4ada` (“Preserve separate authentication cookies in Node HTTP responses”).
- GitHub reports no open pull requests and no open issues at this audit.
- GitHub Actions run `47577273119` (“CRYPT4 web checks”) for the verified HEAD completed successfully. Its `verify` job passed `npm ci`, `npm test`, and `npm run build`.
- The current README still describes a private review and fictitious demo/partner submissions; it explicitly says Android and communications features are planned.
- Android README describes a local-only Matrix lab APK. It says TAKATAK account integration, Play Store distribution, persistent keys, and handset tests remain future work.
- The project blueprint is a product/architecture plan, not evidence of a live production deployment.

## Production blockers — do not bypass

1. **Database architecture — code path in PR #10 (`feature/postgres-persistence`), CI run `47605489318` green, awaiting merge by Matt:** the Node runtime now uses PostgreSQL through `DATABASE_URL` (`scripts/postgres.mjs`, migrations in `drizzle/postgres/`) and refuses to start with `NODE_ENV=production` unless `DATABASE_URL` is set. SQLite stays development/test-only. Still open: (a) merge of PR #10 (not done by the agent: merge permission was refused in-session); (b) no Coolify PostgreSQL service has been connected or verified — that is part of blocker 3; (c) the PostgreSQL client is a small in-repo wire-protocol client because package installs were unavailable in the session (see `docs/notes/2026-12-05-postgres-adapter.md`); replacing it with `pg` (node-postgres) is recommended once installs are possible. MongoDB remains prohibited.
2. **TAKATAK production OIDC not verified:** `scripts/serve.mjs` expects `CRYPT4_ORIGIN`, `TAKATAK_ISSUER`, and `TAKATAK_CLIENT_ID` (plus optional confidential-client secret). A real production client registration, exact issuer, audience/claims contract, callback allow-list, and live login have not been verified. Do not invent values or expose secrets.
3. **Production hosting and domain not verified:** no live Coolify service, production origin, DNS/certificate, PostgreSQL service, backup/restore proof, or deployment result was available in the inspected repository evidence. Blueprint hostnames are proposals only.
4. **Public intake is not launch-ready:** intake is disabled by default and the page copy explicitly requests fictitious information for private review. Do not enable public intake or accept real customer information until the database, privacy/retention, abuse controls, operational workflow, and approved SMTP-only acknowledgement path are implemented and verified.
5. **Android/messaging is not a production client:** current Android deliverable is explicitly a lab client connected to a local test Matrix server; keys are in memory. Do not represent it as a live secure communications release.

## Permanent operating constraints

- No purchases or subscriptions.
- No external message, email, invitation, or announcement without Matt's item-specific approval.
- Production only for an approved release; never misrepresent local tests as live verification.
- Email delivery must use SMTP only.
- MongoDB is prohibited. Backend database must be PostgreSQL self-hosted on Coolify.
- Never delete, expire, rotate, or renew any existing Stripe key.
- Never commit secrets, tokens, private keys, customer data, or production credentials.
- Keep existing verified work intact. Record progress before, during, and after each work session.

## Next safe work sequence

1. ~~Implement and test a PostgreSQL-backed persistence adapter and migrations~~ — done, PR #10 (green CI, awaiting merge).
2. ~~Add PostgreSQL integration tests~~ — done (`test/postgres.test.js`, CI `postgres:16` service). Optional follow-up: swap the in-repo client for `pg` when dependency installs are available.
3. Verify the real TAKATAK production OIDC registration and callback configuration without disclosing credentials.
4. Review and implement abuse/rate limiting, privacy/retention, audit, backups, restore, readiness, and SMTP-only operational acknowledgement.
5. Confirm the actual Coolify service, PostgreSQL endpoint, production hostname, TLS, environment variables, and release/rollback plan.
6. Deploy only after the blockers above are closed; then verify the exact production commit, `/healthz`, `/readyz`, real TAKATAK sign-in, tenant isolation, and permitted workflows. Keep public intake off until separately approved.

## Audit trail

- 2026-12-05 — Taktak: resumed from main after PR #9; confirmed no open PRs/issues and green web CI on `efa0652`. Inspected README, blueprint, Dockerfile, Node runtime, identity integration, and Android README. No production deployment was performed. PostgreSQL-vs-SQLite mismatch and missing live OIDC/hosting evidence recorded as blockers.
- 2026-12-05 ~23:00 — Taktak: started from `7c0d3e4` (main). No open issues/PRs. Implemented PostgreSQL persistence on branch `feature/postgres-persistence`: dependency-free PG client (SCRAM-SHA-256/MD5/password auth, TLS `require`/`verify-full`, bounded pool, reconnect), PostgreSQL migrations with advisory lock and version table, production refusal without `DATABASE_URL`, `scripts/access.mjs` on PostgreSQL. Verified locally against PostgreSQL 16.x: migrations (incl. 3 concurrent starts and newer-schema refusal), 20 concurrent intake submissions with one idempotency key → 1×202 + 19×200 and one row, login state consumed once under 10 concurrent attempts, session summary/expiry/revocation/logout, `/healthz` + `/readyz` from `serve.mjs` in production mode, TLS both modes, wrong password rejected, reconnect after server restart. Local limitation: `npm ci` was blocked (no package network), so the OIDC test (needs `jose`) only runs in CI. No deployment, no external message, no purchase.
- 2026-12-05 ~23:05 — Taktak: PR #10 opened. GitHub Actions run `47605489318` (Node 24, PostgreSQL service 16.16) green: `npm test` 15 passed / 0 failed / 0 skipped (OIDC test included), `npm run build` OK. **Blocked:** the session refused the merge of PR #10 into main, so it is left for Matt to merge (no deployment is triggered by this workflow).
