# CRYPT4 — Status / handoff

**Updated:** 2026-12-06 10:22 (Montréal)  
**Maintainer note:** Taktak  
**Repository:** https://github.com/takatakca/CRYPT4  
**Branch:** main  
**Verified main HEAD:** `f03bcc6abb07912a913595fdfe08b3ca3bfe3ccd`

## Verified baseline

- PR #9 (`fix/node-session-cookies`) is merged into main. Merge commit: `efa0652`; underlying fix: `0e8f4ada` (“Preserve separate authentication cookies in Node HTTP responses”).
- PR #10 (`feature/postgres-persistence`) is now merged into main. Merge commit: `f37f43563d53deb0af984a92c03f5561d8cf8eb3`; implementation commit: `061499a`. The previous note saying PR #10 awaited Matt is stale and superseded.
- PR #11 (`feature/security-transparency-center`) was merged as `9d77be0d92f93fe9df339934e6b61d8383bb9b29` after CI run `47666796653` passed. It adds the bilingual security transparency center, route tests, and the CryptCom comparison.
- GitHub reports no open pull requests and no open issues at this audit.
- GitHub Actions run `47653851247` (“CRYPT4 web checks”) for merge commit `f37f435` completed successfully. The `verify` job passed `npm ci`, `npm test`, and `npm run build`; its PostgreSQL 16 service was healthy for CI integration tests.
- GitHub Actions run `47666906127` (“CRYPT4 web checks”) after PR #11 merge completed successfully. Its `verify` job passed `npm ci`, `npm test`, and `npm run build`.
- The current README still describes a private review and fictitious demo/partner submissions; it explicitly says Android and communications features are planned.
- Android README describes a local-only Matrix lab APK. It says TAKATAK account integration, Play Store distribution, persistent keys, and handset tests remain future work.
- The project blueprint is a product/architecture plan, not evidence of a live production deployment.

## Production blockers — do not bypass

1. **Database runtime:** PR #10 is merged. Production uses PostgreSQL through `DATABASE_URL` (`scripts/postgres.mjs`, migrations in `drizzle/postgres/`) and refuses to start in production without it. SQLite stays development/test-only. Still open: (a) no Coolify PostgreSQL service has been connected or verified; (b) the in-repo wire-protocol client is a temporary minimal implementation; review and replace with maintained `pg` (node-postgres) once dependency installation is available, then rerun CI. MongoDB remains prohibited.
2. **TAKATAK production OIDC not verified:** `scripts/serve.mjs` expects `CRYPT4_ORIGIN`, `TAKATAK_ISSUER`, and `TAKATAK_CLIENT_ID` (plus optional confidential-client secret). A real production client registration, exact issuer, audience/claims contract, callback allow-list, and live login have not been verified. Do not invent values or expose secrets.
3. **Production hosting and domain not verified:** no live Coolify service, production origin, DNS/certificate, PostgreSQL service, backup/restore proof, or deployment result was available in the inspected repository evidence. Blueprint hostnames are proposals only.
4. **Public intake is not launch-ready:** intake is disabled by default and the page copy explicitly requests fictitious information for private review. Do not enable public intake or accept real customer information until the database, privacy/retention, abuse controls, operational workflow, and approved SMTP-only acknowledgement path are implemented and verified.
5. **Android/messaging is not a production client:** current Android deliverable is explicitly a lab client connected to a local test Matrix server; keys are in memory. Do not represent it as a live secure communications release.


9. **MIMT.CA public-site integration is a separate repository:** `takatakca/mimtcaapp` PR #112 (CRYPT4 bilingual product page) is merged; PR #129 (live SHA verification) is merged; its current main observed in this audit is `8c48b24810694dbd8ef0e2e9e210f3c39fc18e1b`. The live public page still describes CRYPT4 as an invite-only pilot. Owner-side deployment is blocked by open `mimtcaapp` issue #128, which records Coolify API HTTP 401 and a stale website manifest. The issue requests an administrator to replace the `COOLIFY_TOKEN` secret with an authorized token and verify deployment. Do not request or store the token in chat. Do not claim MIMT site integration is LIVE until exact production SHAs are verified.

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

1. ~~Implement and test a PostgreSQL-backed persistence adapter and migrations~~ — done; PR #10 merged as `f37f435`; CI green.
2. ~~Add PostgreSQL integration tests~~ — done (`test/postgres.test.js`, CI `postgres:16` service). Optional follow-up: swap the in-repo client for `pg` when dependency installs are available.
3. Verify the real TAKATAK production OIDC registration and callback configuration without disclosing credentials.
4. Review and implement abuse/rate limiting, privacy/retention, audit, backups, restore, readiness, and SMTP-only operational acknowledgement.
5. Confirm the actual Coolify service, PostgreSQL endpoint, production hostname, TLS, environment variables, and release/rollback plan.
6. Deploy only after the blockers above are closed; then verify the exact production commit, `/healthz`, `/readyz`, real TAKATAK sign-in, tenant isolation, and permitted workflows. Keep public intake off until separately approved.
7. Competitor analysis: see `docs/COMPETITOR-CRYPTCOM.md`. CryptCom publicly markets encrypted messaging, media, vault, calls, translation, partner support and QR activation; its security claims are not independently validated. CRYPT4's bilingual security transparency center was merged in PR #11 as `9d77be0` after CI run `47666796653` passed.
8. Public MIMT `/securise/` and `/en/secure/` pages were checked live on 2026-12-06 and still describe CRYPT4 as an invite-only pilot with features in development. Do not remove those disclosures until the production stack and customer workflows are actually live; page ownership is in a separate MIMT site repository/pipeline.

## Audit trail

- 2026-12-07 (suite 4) — Taktak: made migration 0002 verifiable at deploy time — `/readyz` now CROSS JOINs all four required tables (`workspace_sessions`, `intake`, `contact_requests`, `privacy_requests`) and returns 503 if any is missing, so a green `/readyz` proves 0002 applied; wrapped in try/catch as a proper readiness probe. Added `test/readyz.test.js` (ready with full schema; 503 with no DB; 503 when a 0002 table is dropped). Confirmed via `gh`: no D1/wrangler config in repo (PostgreSQL/Coolify is the path; 0002 auto-applies at startup, CI postgres test green). Merge prep for Matt (NOT merged, awaiting his order): PR #13 mergeable=clean against main; PR #12 (intake rate-limit) mergeable=dirty — conflicts with main and needs resolution/rebase before it can merge. Local non-jose tests 11/11; CI authoritative. SMTP prod config, new-customer discount, and #12/#13 merge order remain Matt's decisions. No deployment performed.

- 2026-12-07 (suite 3) — Taktak: added `docs/E2EE-DESIGN.md` (E2EE architecture for the legitimate enterprise messaging layer — X3DH + Double Ratchet, AES-256-GCM, on-device keys, passphrase-encrypted backup, TAK Auth account identity, Law 25 metadata minimization; marked CONCEPTION/not-yet-implemented; evasion/anti-forensic features explicitly excluded). Added `docs/DEPLOY-MIGRATIONS.md`: migration 0002 auto-applies on the canonical PostgreSQL/Coolify path (verify via `crypt4_schema_migrations` + `/readyz`), with an honest note that NO Cloudflare Worker/D1 config exists in the repo (standing rule is PostgreSQL-only); an optional D1 procedure reuses the canonical `drizzle/` SQLite files without duplicating SQL. Added `test/migrations-consistency.test.js` (fails if the SQLite and PostgreSQL migration lists drift or a file is missing in either dialect). Local non-jose tests 11/11; CI authoritative. No deployment or live migration performed from this session.

- 2026-12-07 (suite 2) — Taktak: owner-set plan prices posed (Matt, chat 2026-12-07) — 3-month plan 1 000 $/month, 6-month plan 5 000 $ total. Now the default prices on the offers page FR/EN/ES (`worker/commerce.js`, `DEFAULT_PRICES`), still overridable via `CRYPT4_PLAN_3M_PRICE` / `CRYPT4_PLAN_6M_PRICE`; new test in `test/commerce.test.js` (defaults in all locales + env override), local pure commerce tests green (5/5). Notes updated (`docs/notes/2026-12-07-loi25-commerce.md` + Drive note). Still pending from owner: new-customer discount value, PR #12/#13 merge order, production SMTP config. On branch `feature/loi25-langues-commerce` (PR #13). No deployment performed.

- 2026-12-07 (suite) — Taktak: operator console now surfaces the new request tables. `/espace/` shows operator-only sections "Demandes commerciales" (contact_requests: demo/consultation/partner/newsletter) and "Demandes Loi 25" (privacy_requests: access/rectification/deletion), each with received → in_review → closed advancement via `POST /v1/operator/contact/:id/:next` and `/v1/operator/privacy/:id/:next`, under the same operator + same-origin guard as the intake inbox. Added `test/operator-console.test.js` (operator sees + advances; non-operator sees nothing and is 404'd). Non-jose local tests green (9/9); jose-dependent tests + build verified in CI on the PR. On branch `feature/loi25-langues-commerce` (PR #13). No deployment performed.

- 2026-12-07 — Taktak: CRYPT4 confirmed as a legitimate enterprise security/privacy product, sold openly for lawful purposes only. Evasion / anti-forensic features (IMEI changing, evidence-destruction wipe, app disguise, disabling security updates, anti-surveillance relays/IP rotation, voice changer) are explicitly out of scope and are neither described nor built. On branch `feature/loi25-langues-commerce`: Law 25 privacy policy (FR/EN/ES, officer Pierre Lévesque, cookie-consent banner, functional access/rectification/deletion request endpoint + `privacy_requests` table); FR/EN/ES language selector with browser-default negotiation at `/` and a remembered `crypt4_lang` cookie; demo (name/email/phone/message), consultation, partner and newsletter forms (`contact_requests` table, `POST /v1/public/contact`); commercial offers page (3/6-month plans with worldwide data, cyber-services catalogue); Québec/Canada end-user agreement (lawful-use-only); new-customer discount popup (shown once; only when a discount value is configured) and a help bubble placed off the action buttons; SMTP-only acknowledgement (`scripts/smtp.mjs`, sending disabled by default, no third-party email API) injected via `env.acknowledge` so the Worker bundle stays free of node:net/node:tls; migration 0002 (SQLite + PostgreSQL). New pure tests pass locally (forms, commerce); integration test added for CI. `npm ci`/esbuild could not run locally (no registry network) — CI is authoritative. Values pending from owner: discount, 3/6-month prices, production SMTP config. Operator-console surfacing of the new tables, D1 migration application, and the device/E2EE/OS layer remain follow-ups. No deployment or external communication performed from this session except the completion status email requested by Matt.


- 2026-12-05 — Taktak: resumed from main after PR #9; confirmed no open PRs/issues and green web CI on `efa0652`. Inspected README, blueprint, Dockerfile, Node runtime, identity integration, and Android README. No production deployment was performed. PostgreSQL-vs-SQLite mismatch and missing live OIDC/hosting evidence recorded as blockers.
- 2026-12-05 ~23:00 — Taktak: started from `7c0d3e4` (main). No open issues/PRs. Implemented PostgreSQL persistence on branch `feature/postgres-persistence`: dependency-free PG client (SCRAM-SHA-256/MD5/password auth, TLS `require`/`verify-full`, bounded pool, reconnect), PostgreSQL migrations with advisory lock and version table, production refusal without `DATABASE_URL`, `scripts/access.mjs` on PostgreSQL. Verified locally against PostgreSQL 16.x: migrations (incl. 3 concurrent starts and newer-schema refusal), 20 concurrent intake submissions with one idempotency key → 1×202 + 19×200 and one row, login state consumed once under 10 concurrent attempts, session summary/expiry/revocation/logout, `/healthz` + `/readyz` from `serve.mjs` in production mode, TLS both modes, wrong password rejected, reconnect after server restart. Local limitation: `npm ci` was blocked (no package network), so the OIDC test (needs `jose`) only runs in CI. No deployment, no external message, no purchase.
- 2026-12-05 ~23:05 — Taktak: PR #10 opened. GitHub Actions run `47605489318` (Node 24, PostgreSQL service 16.16) green: `npm test` 15 passed / 0 failed / 0 skipped (OIDC test included), `npm run build` OK. **Blocked:** the session refused the merge of PR #10 into main, so it is left for Matt to merge (no deployment is triggered by this workflow).

- 2026-12-06 10:22 — Taktak: fresh audit found PR #10 merged at `f37f435`; run `47653851247` passed `npm ci`, `npm test`, and `npm run build` with PostgreSQL 16 CI service. Created branch `feature/security-transparency-center` with a bilingual security transparency page, navigation link, route tests, and CryptCom competitor comparison. No Coolify, production DNS, TAKATAK production OIDC registration, SMTP delivery, Android signing/release, or live Matrix service access is available in this session. No production deployment or external communication performed.

- 2026-12-06 10:22 — Taktak: direct competitor CryptCom reviewed against its official site and public EULA; analysis saved in `docs/COMPETITOR-CRYPTCOM.md`. Public MIMT CRYPT4 pages checked live and still describe an invite-only pilot. Security transparency center, bilingual route tests, competitor analysis and handoff update merged via PR #11 as `9d77be0`; CI run `47666796653` passed `npm ci`, `npm test`, and `npm run build` with PostgreSQL service. No live deployment was made. The exact production origin, Coolify service/database, TAKATAK OIDC registration, SMTP config, Matrix homeserver, Android signing/release and device tests remain unverified or owner-dependent.

- 2026-12-06 10:22 — Taktak: cross-repository check of `takatakca/mimtcaapp` confirmed CRYPT4 website PR #112 merged and SHA-verification PR #129 merged; current MIMT app repo main observed as `8c48b248`. Its issue #128 remains open and records Coolify API 401 and stale website manifest; administrator replacement of `COOLIFY_TOKEN` is owner-dependent. Public `mimt.ca/securise/` and `/en/secure/` still present the CRYPT4 invite-only pilot wording. No MIMT or CRYPT4 production deployment was triggered from this session.


## 2026-12-07 — Directives globales sites : langues, inscription, aide et Loi 25

Ordre de Matt reçu le 2026-12-07, applicable à CRYPT4 dans le cadre de sa reprise :

- **Langues** : sélecteur toujours visible FR / EN / ES; langue du navigateur comme défaut; préférence mémorisée; traduire les parcours essentiels (navigation, réservation/achat si présents, pop-up, confidentialité), sans traduction exhaustive de tous les contenus.
- **Pop-up d'inscription** : inscription directe avec rabais nouveau client uniquement si le montant est explicitement trouvé dans les notes canoniques du projet; sinon préparer la mécanique sans montant et signaler l'absence de montant. Ne jamais inventer de valeur. FR/EN/ES selon la langue du navigateur; ne plus réafficher après inscription.
- **Aide** : bulle discrète en bas à droite, sans recouvrir les actions principales; contrôle mobile obligatoire.
- **Loi 25** : maintenir les exigences de l'ordre précédent : politique FR/EN, Pierre Lévesque nommé responsable, accès depuis chaque page, consentement préalable réel aux témoins/traceurs, finalités déclarées, droits d'accès/rectification/suppression/retrait opérationnels, formulaires conformes.

### État de preuve au moment de cette note

- Dépôt CRYPT4 branche principale observé à e54cfb766eb86469f752ada74ceecad8d4e65cee; PR #12 ouverte, non fusionnée, état mergeable. Cette PR concerne la limitation d'abus, pas les directives UX ci-dessus.
- Le README décrit toujours une revue privée et des demandes fictives; Android et communications sont présentés comme prévus.
- Le handoff existant indique que l'origine Coolify, la base PostgreSQL de production, l'OIDC réel, SMTP et le déploiement ne sont pas vérifiés. Le site MIMT public est une intégration dans un dépôt distinct (takatakca/mimtcaapp); l'ancienne vérification notée dans le handoff indiquait encore un pilote sur invitation et un blocage de déploiement lié à l'accès Coolify.
- Aucune preuve actuelle n'a été obtenue dans cette passe pour un sélecteur FR/EN/ES, la mémorisation du choix, le pop-up d'inscription, le montant du rabais, l'état inscrit/non-inscrit, la bulle d'aide sur mobile, ni les contrôles Loi 25 en production. **Ne pas déclarer ces éléments livrés ou conformes.**
- Recherche Drive ciblée « CRYPT4 MIMT secure communications » n'a retourné aucun document canonique. Le journal général « 00 — JOURNAL — État en direct » existe, mais le dossier/notes Drive propres à CRYPT4 restent à localiser avant toute prétention de synchronisation projet.
- Prochaine séquence : identifier le site et le pipeline publics exacts; vérifier les notes Drive canoniques et le montant de rabais; implémenter les parcours essentiels FR/EN/ES et le pop-up sans valeur inventée; placer la bulle d'aide; auditer/corriger chaque point Loi 25; CI, revue, fusion, déploiement seulement après levée des bloqueurs; contrôle LIVE desktop/mobile avec SHA servi.

— Taktak
