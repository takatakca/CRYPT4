# CRYPT4 — Status / handoff

**Updated:** 2026-12-05 (Montréal)  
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

1. **Database architecture mismatch (blocking):** current Node runtime uses `node:sqlite` through `scripts/sqlite.mjs` and defaults to `data/crypt4.sqlite`. The Dockerfile mounts `/app/data`. The approved project requirement is PostgreSQL self-hosted on Coolify; the blueprint also specifies PostgreSQL and `DATABASE_URL`. No PostgreSQL adapter or verified PostgreSQL migration path has been established in this audit. Do not deploy this SQLite runtime as production and do not introduce MongoDB.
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

1. Implement and test a PostgreSQL-backed persistence adapter and migrations, preserving the current HTTP contracts and idempotency/session behavior. Keep SQLite strictly as a local test adapter only if needed.
2. Add PostgreSQL integration tests for migrations, concurrent idempotency, login-state single-use, session expiry, and session revocation.
3. Verify the real TAKATAK production OIDC registration and callback configuration without disclosing credentials.
4. Review and implement abuse/rate limiting, privacy/retention, audit, backups, restore, readiness, and SMTP-only operational acknowledgement.
5. Confirm the actual Coolify service, PostgreSQL endpoint, production hostname, TLS, environment variables, and release/rollback plan.
6. Deploy only after the blockers above are closed; then verify the exact production commit, `/healthz`, `/readyz`, real TAKATAK sign-in, tenant isolation, and permitted workflows. Keep public intake off until separately approved.

## Audit trail

- 2026-12-05 — Taktak: resumed from main after PR #9; confirmed no open PRs/issues and green web CI on `efa0652`. Inspected README, blueprint, Dockerfile, Node runtime, identity integration, and Android README. No production deployment was performed. PostgreSQL-vs-SQLite mismatch and missing live OIDC/hosting evidence recorded as blockers.
