# CRYPT4 — TAKATAK OIDC endpoint-origin hardening — 2026-12-14

## Finding
The existing verifier already pinned the Discovery issuer, PKCE S256, JWT issuer/audience, nonce, state and secure session cookies. However, its Discovery validation accepted any HTTPS authorization, token or JWKS endpoint even when the URL origin differed from the configured issuer. The authorization code could therefore be directed to an unapproved HTTPS token endpoint, and key verification could be delegated to an unapproved JWKS host.

## Change on branch
- Default trust boundary is now the exact HTTPS origin of the configured TAKATAK issuer.
- Optional `TAKATAK_ALLOWED_ENDPOINT_ORIGINS` permits only explicit, canonical HTTPS origins; paths, query strings, credentials, fragments, empty entries and non-HTTPS origins fail closed.
- Authorization, token and JWKS endpoints are all checked against that allowlist before use.
- Discovery and token fetches use `cache: no-store` and `redirect: error`.
- Remote JWKS fetches explicitly use `cache: no-store` and `redirect: manual`; jose accepts only HTTP 200 for a JWKS response.
- Node runtime passes the optional allowlist variable through. No production value is set or inferred.

## Tests added
- Each of authorization_endpoint, token_endpoint and jwks_uri rejects an unapproved cross-origin HTTPS host before a second fetch or redirect.
- An explicitly allowlisted HTTPS origin is accepted.
- A malformed allowlist fails closed before Discovery is fetched.
- The existing full synthetic OIDC flow now asserts no-store and redirect policy for Discovery, token and JWKS requests.

## Safety / release boundary
Source and synthetic tests only. No runtime config or secrets read, no live OAuth, no OTP/email/SMS, no DB/customer data access, no logout, no reset, no purchase, no merge, no deployment or restart. Production OIDC client registration, exact issuer, endpoint-origin values and Coolify deployment remain owner/operator gates. This PR does not claim LIVE verification.
