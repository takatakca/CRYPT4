# CRYPT4 · MIMT Secure Communications

**Product, engineering and launch blueprint**  
**Repository** [takatakca/CRYPT4](https://github.com/takatakca/CRYPT4) · **Revision** 1.0 · **Date** December 4, 2026

## 1. Product decision and launch scope

Build CRYPT4 as MIMT’s own secure communications product, and bring the offering to **MIMT.CA** through a dedicated product section linked from the main navigation. Keep the current MIMT Mobile and MIMT Affaires customer journeys in place. CRYPT4 owns its product code and communications infrastructure. TAKATAK remains the source of human identity and tenant authorization. MIMT owns customer relationships and device support.

| Release | Customer-visible scope | Exit condition |
|---|---|---|
| Website | French-first site with English equivalents, security model, demo requests, partner applications, and support entry. | Mobile and desktop flows pass. Any prelaunch features are explicitly labelled as planned. |
| Closed Android pilot | Invite-only users, verified devices, one-to-one and group messaging, encrypted attachments and voice notes, device revocation, and partner-managed invitations. | Tenant isolation, key handling, delivery, and restore tests pass on the supported handset matrix. |
| Communications release | In-app voice and video, encrypted local vault and optional user-controlled recovery, Android Enterprise enrollment for approved fleets. | Call-media encryption, recovery, fleet controls, and incident drills pass. |
| Commercial release | Partner activation at scale, subscriptions or invoices if selected, contractual support, and published product limitations. | Operations, privacy, security, hardware supply, and finance owners sign off. |

**Implementation baseline**  
MIMT builds original branding, copy, interfaces, code, and device workflows. The public CryptCom pages are a feature reference. Its posted end-user terms limit reproduction and derivative works. The MIMT licence type and any separate asset or white-label rights are unverified. This roadmap does not depend on a CryptCom account, codebase, API, or licence grant. [1][2]

**Repository baseline**  
The supplied CRYPT4 repository is the implementation target. At review, `main` contains the repository title in its README. All designs and launch values below are proposed. The MIMT telecom site already advertises public phone services, so CRYPT4 must have its own release flag and deployment boundaries. [3]

## 2. Reference feature map

| Public CryptCom offering | CRYPT4 implementation | Release |
|---|---|---|
| Public home, product overview, security page, demo intake and distribution partners | Original bilingual MIMT.CA pages, first-party intake, partner onboarding and support routing. | Website |
| Protected one-to-one and group messaging | Invite-only encrypted rooms, verified devices, opt-in receipts, and member management. No public room directory. | Pilot |
| Photos, videos and voice messages | Client-encrypted attachments with client-side previews and bounded upload size. Encrypt edited copies before upload. | Pilot |
| Hybrid email and chat, translation | Keep CRYPT4 messaging inside encrypted rooms. Evaluate on-device translation. Consider external email as a separately labelled integration after review. | Later |
| Edit, delete and message timers | Encrypted edits and deletion requests, plus clearly disclosed expiration and server-retention rules. Recipients can keep copies. | Pilot / later timers |
| Encrypted notes and vault | Local app-private vault for files and notes, with optional opt-in encrypted recovery after key review. | Communications |
| In-app voice and video | WebRTC with validated end-to-end media protection and independent device authorization. PSTN and SMS remain distinct MIMT products. | Communications |
| Protected Android handset and QR activation | Standard supported Android Enterprise workflows, clearly managed profiles or company-owned devices, expiring provisioning, and signed updates. | Communications |
| SIM bundles and international connectivity | Standard carrier/eSIM packages subject to supply, supported hardware, carrier terms and coverage. | Commercial option |
| Anonymous group experience | Private group metadata in the UI, optional display names and restricted directory visibility. Publish what membership data remains visible to service operators. | Later |
| Privacy controls on the device | App lock, obscured notification previews, approved device revocation and documented selective work-profile removal. | Pilot / communications |
| Anti-surveillance handset claims and concealment | CRYPT4’s device scope is standard Android identifiers, a visible app, documented fleet controls, and signed patches. Marketing sticks to capabilities that testing can demonstrate. | Product decision |
| In-app support, reseller tooling | Support ticket workflow, assigned partner fleets, asset and activation status, and audit trail. | Website / pilot |

## 3. MIMT.CA site and customer journeys

| Proposed route | Purpose and actions |
|---|---|
| `/securise/` and `/en/secure/` | Product overview, use cases, availability, product limitations, demo and partner calls to action. |
| `/securise/fonctionnalites/` | Messaging, group controls, file sharing, communication, vault and managed-device capabilities. Read status from the release catalogue. |
| `/securise/securite/` | Threat model summary, encryption endpoints, visible metadata, device recovery and limitations. Include vulnerability reporting contact once approved. |
| `/securise/appareils/` | Supported OS and models, ownership modes, activation steps, update windows, eSIM and coverage where confirmed. |
| `/securise/partenaires/` | Reseller eligibility, territory, product terms, application and onboarding. |
| `/securise/demo/` | Business name, work email, language, approximate team size and stated interest. Separate transactional acknowledgement from optional marketing consent. |
| `/securise/soutien/` | Public knowledge base and sign-in. Authenticated tickets for activation, device loss and account help. |
| `/en/secure/…` | Localized route equivalents with canonical and hreflang tags, accessible language switching and equivalent legal and security copy. |

**Visual direction.** Use MIMT branding and a product illustration showing the Android app and managed fleet. Structure the home page around product summary, the three primary capabilities, enrollment, the security model and a demo CTA. Use original screenshots after pilot hardware is available.

**Journeys.** Prospect chooses demo → validates request → receives confirmation → sales reviews and offers a pilot. Partner submits business details → MIMT approves scope and agreement → partner sees assigned accounts and devices → activation ledger shows delivery. Existing customer signs in through TAKATAK → CRYPT4 resolves tenant membership → authorized user opens only the screens permitted by role.

**Validation.** Require server-side validation, request rate limits, spam controls, retries and consent-version records. Status texts must distinguish received, queued and delivered. Include WCAG 2.2 AA as the design target, test keyboard navigation, and verify forms in French and English. Publish contact and availability claims only after ownership is assigned.

**Domain plan.** Keep public pages on MIMT.CA. Proposed separate origins are `secure.mimt.ca` for the customer and partner portal, and `crypt-api.mimt.ca` for CRYPT4 APIs. Validate zone access, DNS conflicts, certificate issuance, reverse-proxy routing and cookies before adopting names. Confirm the actual MIMT marketing repository and delivery pipeline before committing route changes.

## 4. System architecture and repository layout

| Boundary | Implementation | Data it handles |
|---|---|---|
| MIMT public site | Existing marketing frontend hosts the CRYPT4 pages and forwards intake to a narrowly scoped API. | Public content and demo form fields. |
| Android client | Kotlin, Jetpack Compose, Matrix Rust SDK via supported Android bindings subject to proof of concept, Android Keystore and vetted media SDK. | Plaintext and private key material on authorized endpoints. |
| Portal and control API | Next.js portal and Node.js/TypeScript API with OpenAPI. Central authorization and PostgreSQL. | Accounts, organization assignments, devices, tickets, entitlements and audit events. |
| Messaging plane | Matrix-compatible homeserver with federation disabled and encrypted rooms enforced. Private object storage where supported by the selected media implementation. | Ciphertext and delivery metadata. |
| Real-time calls | WebRTC signaling, TURN and SFU where needed. Maintain a separate approved key distribution and participant verification flow. | Network and call metadata, encrypted media frames when supported. |
| TAKATAK and device provider | TAKATAK for sign-in and membership. Approved EMM integration for fleet policy. | Scoped identity claims and authorized device management attributes. |

**Deployment topology.** Frontend → control API → private PostgreSQL and durable jobs. Android → scoped control API and messaging homeserver. Clients → TURN or SFU for media. EMM and optional billing send verified webhooks → event inbox → worker. Use distinct credentials, service identities and data stores by environment and plane. Services talk through versioned contracts. No CRYPT4 direct connection to the TAKATAK master database.

| Proposed path | Ownership |
|---|---|
| `apps/android/` · `apps/portal/` | Mobile client and private web workspace. |
| `apps/control-api/` · `apps/jobs/` | Tenant boundaries, enrollment, tickets, webhooks and durable jobs. |
| `packages/contracts/` | OpenAPI contracts, shared schemas, typed identifiers and integration fixtures. |
| `infra/` · `docs/adr/` · `docs/runbooks/` | Coolify release definitions, design decisions, privacy data map and operations. |
| `packages/marketing-content/` | Copy and route contract for integration into the actual MIMT.CA repository. |

**Build versus buy.** Build the MIMT experience, partner tools and policy orchestration. Adopt audited protocol implementations, supported Android management and managed payments where appropriate. Confirm each SDK’s licence, maintenance policy, supported versions and deployment terms before selection.

## 5. Identity, authorization and data model

**Authentication.** Use TAKATAK sign-in with its supported phone, Google and email flows. Choose OAuth authorization code with PKCE where supported, verify issuer, audience and approved callback origins, and use server-side portal sessions with secure cookies. Obtain the actual issuer metadata and supported audiences from the TAKATAK owner. Privileged actions require stronger authentication and recent step-up. Use the issuer and immutable subject as identity, never a phone number or editable email as the primary key.

| Role | Scope |
|---|---|
| Member | Own devices, own support requests and rooms in which they hold membership. Verify new devices and request revocation. |
| Organization admin | Own organization’s memberships, invitations, approved policy and device inventory. Can never view room plaintext through admin tools. |
| Partner operator | Only explicitly assigned customer organizations and delegated activations. Access to tickets is separately granted. |
| MIMT support | Assigned tickets and necessary diagnostics with access expiry. User supplies any needed conversation content deliberately. |
| MIMT platform admin | Service configuration and incident response with MFA, scoped break-glass access and audit logging. |

**Tenant enforcement.** Resolve membership from trusted identity and tenant API data. Validate organization and resource access on every operation, including jobs, exports, media and webhook consumers. Use tenant foreign keys and database policies as defense in depth. Treat messaging rooms as another authorization boundary. Block cross-tenant discovery and invites by default. Explicit external collaboration, if added, has its own approval and policy.

| Records | Minimum fields and constraints |
|---|---|
| `organizations`, `subjects`, `memberships`, `partner_assignments` | Stable IDs, master references, tenant, role, scope, status and expiry. Unique subject by issuer and subject. |
| `devices`, `enrollment_requests`, `activation_events` | Tenant, subject, provider device or enrollment reference, key fingerprint, token hash, state and timestamps. Enrollment expiry and single redemption enforced transactionally. |
| `tickets`, `demo_requests`, `consent_records` | Intent, language, owner, status and policy version. Apply a documented retention rule to each dataset. |
| `entitlements`, `webhook_inbox`, `audit_events` | Tenant and source event key, effective time, action, outcome and correlation ID. Unique event keys and append-only audit privileges. |

Support and billing systems should never store member keys, recovery phrases or room plaintext. Operational logs should use pseudonymous identifiers where practical. Treat IP addresses, push registrations, device inventory, relationship metadata and timing as sensitive.

## 6. Messaging, vault and calls

**Messaging decisions.** Start with Matrix encrypted rooms and an SDK that supports device verification, cross-signing and client-encrypted attachments. Enforce encryption during supported room creation, reject unsupported room types and plaintext content on CRYPT4 routes, and pin supported client/server versions. Disable federation and unaudited bridges during pilot. Verify that media previews, notifications, traces and support logs cannot expose decrypted content. Push notifications should carry minimal wake-up information. [4]

**Threat boundaries.** Design for account takeover, unauthorized devices, operator misuse, exposed backups and cross-tenant access. Use controlled account provisioning and room creation, and verify whether the chosen homeserver can enforce policy from the Matrix API itself. A modified client cannot be assumed to respect app UI rules. A compromised endpoint or an authorized recipient can still capture plaintext.

**Device trust and recovery.** A TAKATAK login and a verified cryptographic device are separate states. A new device remains pending until a trusted device verifies it or the user presents the approved recovery method. Privileged helpdesk resets may restore control-plane access through approved identity recovery without issuing access to historical keys. Revocation invalidates the session and removes the device from future key distribution. Rotation applies to future traffic. Disclose that prior copies on an offline device may remain available.

**Offline and group behavior.** Use transaction IDs across retries. Keep an encrypted device-local outbox, reconcile receipts and event order, and make sync resilient to interrupted uploads. Rotate or supersede group sessions according to the selected SDK and policy after member removal and confirmed device revocation. Test participant removal during queued sends and multi-device recovery. Document the relationship between server retention, local expiration, backups and recipient copies.

**Vault.** Start with encrypted app-private storage and keys protected by Android Keystore where available. Review platform auto-backup and export behavior, thumbnail generation, recent screen display and logs. If recovery is offered, store only encrypted backup data and keep the recovery secret under user control. Establish a clear recovery and irreversible key-loss journey. Require an audited library and documented cipher/key lifecycle review.

**Calls.** Use WebRTC and evaluate an SFU integration that supports verified endpoint media protection such as SFrame or an equivalent reviewed design. Transport encryption to the relay is insufficient for an end-to-end claim. Define authenticated key exchange, group rekey on membership change and fail-closed behavior if protection is unavailable. Use short-lived TURN credentials and test restrictive networks, reconnect, mute/camera state and handover. Keep PSTN and SMS interoperability out of the encrypted call path. [5]

## 7. Managed Android and partner operations

**Enrollment model.** Support BYOD only through an approved work-profile option and company-owned devices through an approved fully managed path. Start with a vendor EMM integration and an agreed OEM fleet rather than assuming MIMT qualifies to operate Android Management API directly. Google’s current policy limits eligible users and specific use cases, including certain resale configurations. Confirm written coverage for the proposed commercial structure. [6][7]

| Workflow | Control and evidence |
|---|---|
| Allocate device | Partner chooses an approved model and a delegated customer tenant. Record inventory reference, ownership mode and request ID. |
| Issue enrollment | Issue a short-lived CRYPT4 invitation and obtain provider provisioning material through a permitted API or operator path. Redact QR contents in logs. Keep MIMT and EMM token states separate. |
| Bind device | After enrollment, require authenticated member sign-in, match the authorized tenant and validate provider state if available. Record device key fingerprint and policy revision. |
| Update | Enforce the supported Android branch and minimum patch policy. Deliver signed updates through the approved channel with staged rollout and rollback procedures. |
| Lost / replaced | Revoke CRYPT4 session first. For authorized managed devices, use the appropriate documented provider action after checking ownership mode and recording approval. Verify acknowledgement and handle devices that remain offline. |
| Decommission | Disable service entitlement, remove managed access as permitted, close carrier allocation if applicable, and retain limited evidence under the applicable retention rules. |

**Activation state machine.** `requested → issued → redeemed → pending_verification → active`. Terminal alternatives are `expired`, `rejected` and `revoked`. Webhooks may arrive out of order. Reconcile against current vendor state. A new token cancels the old one in the same transaction. Activation must demonstrably fail for expired, replayed and cross-tenant requests.

**Partner operations.** Partner roles must be customer-scoped. Agreements define territory, support escalation, hardware return, billing ownership and responsibility for consent. The portal shows device inventory, activation progress, entitlement and support status. Use adjustable quotas, auditable exports and supervisor review for bulk enrollment.

## 8. API and runtime configuration

| Proposed endpoint | Contract |
|---|---|
| `POST /v1/public/demo-requests` | Validate and rate-limit. Return opaque reference with 202 only after durable acceptance. Queue mail asynchronously. |
| `GET /v1/session/context` | Resolve current TAKATAK subject, tenant selection, effective capabilities and release flags. |
| `POST /v1/organizations/{id}/invites` | Authorized membership or partner scope. Role whitelist, expiry, opaque token and idempotency key. |
| `POST /v1/enrollments/{id}/redeem` | Verify subject and tenant. Consume once using transaction semantics. Return pending verification state. |
| `POST /v1/devices/{id}/revoke` | Step-up for privileged callers, audit reason, invalidate sessions and enqueue independent provider reconciliation. |
| `POST /v1/tickets` | Scoped customer or delegate. Validated attachment rules and scrubbed diagnostics. |
| `POST /v1/webhooks/{provider}` | Verify raw signed request and timestamp, deduplicate, enqueue durably and respond promptly. |
| `GET /healthz` · `GET /readyz` | Liveness is process health. Readiness checks required dependencies without exposing secrets or topology. |

**General API rules.** Publish machine-readable OpenAPI and a typed error envelope with correlation IDs. Use opaque IDs, cursor pagination, explicit limits and UTC timestamps. For mutating retries, persist idempotency key plus request fingerprint under tenant and operation. Return a conflict for the same key with different inputs. Use a transactional outbox and retry ceiling for provider effects.

| Config keys proposed for implementation | Source and treatment |
|---|---|
| `PUBLIC_SITE_ORIGIN`, `PORTAL_ORIGIN`, `API_ORIGIN`, `CORS_ALLOWED_ORIGINS` | Checked DNS and environment-specific values. Restrict web origins. |
| `TAKATAK_ISSUER_URL`, `TAKATAK_CLIENT_ID`, `TAKATAK_AUDIENCE`, `TAKATAK_REDIRECT_URI` | TAKATAK app registration. Add client secret only for confidential clients. |
| `DATABASE_URL`, `MATRIX_BASE_URL`, `MATRIX_SERVER_NAME` | Environment-specific resource endpoints. Treat database URL and privileged server tokens as secrets. |
| `TURN_URLS`, `TURN_SHARED_SECRET`, `RTC_ENDPOINT`, `RTC_SERVICE_KEY` | Approved calling infrastructure. Keep credentials server-side and issue temporary client credentials. |
| `EMM_PROVIDER`, `EMM_WEBHOOK_SECRET`, `MAIL_FROM`, `MAIL_API_KEY` | Selected providers and verified sender. Feature stays disabled until validated. |
| `ENABLE_PUBLIC_INTAKE`, `ENABLE_MANAGED_ENROLLMENT`, `ENABLE_CALLS`, `ENABLE_BILLING` | Start false where integration is unverified. Enable by cohort and environment. |

Store secrets in deployment or CI secret settings. Exclude values from Git, logs, browser bundles and APKs. Maintain a credential ownership and rotation register.

## 9. Infrastructure, privacy and commercial readiness

**Hosting.** Provision separate dev, staging and production deployments. Coolify may host the portal, API and worker if the environment is confirmed. Isolate the messaging database, TURN/media plane, keys, logs and object storage by environment. Restrict database network access, validate certificates, and use signed deploy artifacts and least-privilege credentials. Use encrypted backups, versioned infrastructure and rehearsed restorations. Do not route production messages through development machines or shared test accounts.

**Privacy review.** Assign a privacy lead. Inventory fields, purposes, access, region, subprocessors, deletion and transfers for each service. Evaluate Québec private-sector privacy law, including the impact-assessment requirements for applicable systems and transfers outside Québec, with qualified review. Define incident escalation, breach recording and notifications, access and correction requests, and deletion exercises. Document the practical limits of deletion on recipients’ devices. [8]

**Telecom product distinction.** CRYPT4 in-app calls are a separate flow from MIMT’s virtual numbers, SMS and public telephone network service. If CRYPT4 later offers local VoIP phone service or public numbers, assign the applicable CRTC and 9-1-1 requirements before that feature ships. Show the distinction in product UI and support materials. [3][9]

**Billing boundary.** MIMT product leadership chooses usage, fleet subscription or invoice-based charging and identifies the contracting entity, tax treatment, refund policy and support commitments. Obtain provider approval where required. Keep billing in test mode until finance signs off. Contractor or reseller collections require explicit agreement. Payment suspension may revoke the CRYPT4 subscription, separate from device management actions.

**Pilot service targets.** Proposed targets are 99.9% control API availability, at least 95% online messaging deliveries within 3 seconds in the supported pilot region, and at least 95% first-attempt call setup across the approved test network matrix once calling ships. Measure these against defined denominators and publish customer commitments only after observation. Initial backup objectives are RPO 24 hours and RTO 8 hours for control-plane records, subject to a restore drill. Client key recovery is a separate capability.

## 10. Implementation epics and delivery order

| Epic | Scope and owner | Evidence required |
|---|---|---|
| **C4-01 · Foundation** | Product and platform leads confirm repository, hosting, route ownership and decisions. Scaffold CI, build checks, environments and release flags. | Baseline architecture record, ownership register and successful staging deployment. |
| **C4-02 · Public website** | Web lead ships bilingual feature/security pages, demo and partner forms, privacy copy and help. | Responsive QA, translation review, intake retry tests, analytics/privacy review. |
| **C4-03 · TAKATAK and tenancy** | Identity and backend leads register an app, implement scopes and a two-tenant sandbox. | SSO callback and revocation pass. Cross-tenant reads/writes fail at each boundary. |
| **C4-04 · Android encrypted messaging** | Android and security leads verify SDK, device roles, group joins, attachments, notifications and recovery behavior. | Cross-device proof, plaintext inspection check, offline/replay tests and consented pilot. |
| **C4-05 · Partner and fleet** | Partner ops and backend leads implement scoped enrollment, inventory and support queues. | EMM/OEM approval, two separate partner scopes, managed profile and decommission drills. |
| **C4-06 · Vault and calls** | Android, media and security leads prove vault key recovery and relay-blind media before release. | Call rekey and fail-closed test, recovery and loss drills, privacy and security reviews. |
| **C4-07 · Launch operations** | SRE, product, privacy and finance leads prepare support, availability, incident response, operational costs and launch gates. | Restore evidence, rollback rehearsal, go/no-go approval and clear commercial terms. |

**Parallelizable work.** Website design, CI setup and the messaging SDK proof can proceed independently. TAKATAK staging registration is required for end-to-end identity testing. Vendor agreement and supported device policy are required for production fleet management. Call encryption and vault recovery may ship after the messaging pilot. Sequence production routes after target origins and rollback ownership are confirmed.

## 11. Acceptance, rollout and rollback

| Surface | Required release test |
|---|---|
| Site and requests | Both languages, keyboard/mobile, validation, spam controls, delivery retries, and separate privacy consent. No invented availability or claims. |
| Identity and tenant isolation | Two customers and two partners, stale grants, direct resource references, wrong token audience, revoke session, and protected job/export access. |
| Android and E2EE | Verified devices exchange messages and files. New unverified devices cannot get historical keys. The server, logs, push, backups and attachment storage show no plaintext message content. |
| Key lifecycle | Add, remove and replace devices. Verify revoked devices receive no future keys. Validate recovery with and without the recovery material. Test members removed during an offline send. |
| Calls | Verify media protection in an approved isolated environment, enforce membership-change key handling and block unsupported endpoints if security would downgrade. |
| Managed devices | Validate single-use enrollment, expired QR, wrong tenant, appropriate device action for ownership mode, and disconnected handset handling. |
| Operations | Exercise queue replay, provider outage, out-of-order events, backup restoration, rollback, privacy-request drill and incident communications. |

**Release procedure.** Promote the tested immutable version to staging. Obtain named product and security approval before adding a controlled pilot tenant. Gate public announcements, enrollments, calls and billing independently. Monitor error rates, delivery delays, queue depth, privacy incidents and support load. Increase rollout only after the agreed observation window and gate review.

**Rollback procedure.** Revert site navigation and app flags, pause new enrollment and billing, and restore the prior compatible artifact when tested. Keep database migrations backward-compatible across the rollback window, and record the backup/restore point before destructive maintenance. Preserve evidence and already-issued acknowledgements. Keep current customers’ MIMT telecom access independent from CRYPT4 release controls.

**Operational release records.** Maintain architecture decisions, OpenAPI contract, schema migrations, penetration-test findings and remediation evidence, release notes, owner contact roster, and recovery runbooks. Security sign-off must record scope and any accepted risk. Reserve independently assessed security claims for capabilities explicitly covered by the assessment.

## 12. Decisions to close and source register

| Decision | Owner and required input |
|---|---|
| Website placement and ownership | MIMT product owner confirms exact routes, public website repository, DNS access and visual assets. |
| Production identity | TAKATAK owner issues separate registration for staging/production and confirms tenant claim or tenant API contract and revocation behavior. |
| Product category | MIMT confirms whether the first launch is app-only, managed business fleets, or both. |
| Architecture and suppliers | Security and infrastructure owners approve protocol, SDK, media stack, approved hosting regions, and signing-key custodians. |
| Device commercialization | MIMT operations confirms EMM/OEM agreement, Android eligibility, handset inventory and supported carriers, where applicable. |
| Commercial and compliance | MIMT confirms customer contracting entity, pricing support, privacy owner and jurisdictions. Verify any CryptCom-specific rights separately if the product later uses its assets. |

1. [CryptCom public product and partner features](https://cryptcom.com/)
2. [CryptCom public end-user licence, section 1](https://cryptcom.com/end-user-license-agreement/)
3. [MIMT public telecom offering](https://mimt.ca/)
4. [Matrix Client-Server specification, encryption and device management](https://spec.matrix.org/latest/client-server-api/)
5. [IETF RFC 9605, SFrame](https://www.rfc-editor.org/rfc/rfc9605.html)
6. [Google Android Management API permissible usage](https://developers.google.com/android/management/permissible-usage)
7. [Google Android Enterprise provisioning](https://developers.google.com/android/management/provision-device)
8. [Québec private-sector privacy law, sections 3.3 and 17](https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf)
9. [CRTC local VoIP 9-1-1 obligations](https://crtc.gc.ca/eng/phone/911/VoIP.htm)
