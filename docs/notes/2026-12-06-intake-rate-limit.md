# 2026-12-06 — Reprise finalisation, limite d'abus de la réception

**Signé :** Taktak
**Branche :** `feature/intake-rate-limit` (depuis `main` @ `e54cfb7`)

## Raison exacte du refus de fusion de la PR #10 (2026-12-05)

Le refus ne venait **pas** du dépôt :
- `main` n'est pas protégée (`protected: false`) : aucun ruleset, aucune vérification obligatoire, pas de CODEOWNERS ;
- l'état de la PR était `mergeable_state: clean` et la CI était verte (exécution `47605489318`).

Le refus venait du contrôle de permissions de la session d'agent : l'appel `PUT /pulls/10/merge` a été bloqué avant d'atteindre GitHub. Il n'y avait rien à corriger dans le dépôt. La PR #10 a ensuite été fusionnée par `takatakca` le 2026-12-06 à 13:14 UTC (`f37f435`), et la CI de `main` est verte (`47653851247`).

## Travail de cette session (étape 4 du handoff : limites d'abus)

- Limite par client sur les **nouvelles** demandes de `POST /v1/public/demo-requests` : 5 clés distinctes par 10 min par défaut, réglable avec `CRYPT4_INTAKE_RATE_MAX` et `CRYPT4_INTAKE_RATE_WINDOW_SECONDS`. Au-delà : `429` avec `Retry-After`.
- Une requête déjà acceptée est vérifiée **avant** la limite, donc ses reprises idempotentes répondent toujours `200` (ou `409` si le contenu diffère).
- Vie privée : seule une empreinte SHA-256 salée de l'adresse est stockée, et elle est purgée quand elle sort de la fenêtre.
- Refus par défaut : si le stockage de la limite échoue, la réponse est `503`.
- Adaptateur Node : il supprime `CF-Connecting-IP` et `X-CRYPT4-Client-IP` fournis par le client et fixe lui-même l'adresse (pair TCP, ou `X-Forwarded-For` avec `CRYPT4_TRUSTED_PROXY_HOPS`). **Coolify / Traefik : `CRYPT4_TRUSTED_PROXY_HOPS=1`.**
- Migration `0003_intake_rate_limit` pour SQLite (journal drizzle à jour) et PostgreSQL — renumérotée 0003 après la fusion de la PR #13 (0002 = commerce).

## Vérifié dans la session (PostgreSQL 16 local, Node 22)

- 18 tests sur 19 passent. Le seul échec est le test OIDC, qui exige `jose` : npm est toujours inaccessible dans la session, la CI le couvre.
- SQLite : 3 acceptées puis `429` ; reprise d'une clé acceptée `200` ; contenu modifié `409` ; autre adresse acceptée ; empreintes au format hexadécimal sans l'adresse en clair ; purge après la fenêtre.
- PostgreSQL : 8 nouvelles demandes simultanées depuis une adresse donnent au plus 3 acceptées, le reste en `429`, et le nombre de lignes égale le nombre de `202`. 20 demandes simultanées avec la même clé donnent toujours 1 × 202 et 19 × 200.
- Mise à niveau d'une base PostgreSQL v3 avec des données vers la v4 : données conservées.
- Adaptateur HTTP : les en-têtes d'adresse falsifiés sont ignorés, avec 0 et 1 saut de proxy.

## Ce qui reste bloqué (côté propriétaire, aucun accès dans la session)

1. **Coolify** : aucun accès API ou tableau de bord dans la session. Côté MIMT, l'issue `takatakca/mimtcaapp#128` (selon le handoff et la fiche maître Drive) indique que `COOLIFY_TOKEN` répond HTTP 401. Créer la base PostgreSQL CRYPT4, le service, `DATABASE_URL`, `CRYPT4_ORIGIN`, `CRYPT4_TRUSTED_PROXY_HOPS=1`, le DNS et le TLS demande l'administrateur.
2. **Client OIDC TAKATAK de production** : émetteur, client et callback non enregistrés ni vérifiés.
3. **Réception publique** : la politique de rétention (Loi 25), le parcours opérateur et l'accusé de réception SMTP doivent encore être décidés et validés. La réception reste désactivée par défaut.
4. **Android / Matrix** : client de labo seulement.

Vérifié en direct le 2026-12-06 : `https://mimt.ca/securise/` répond 200 et présente toujours CRYPT4 comme un pilote Android sur invitation, fonctions en développement. Aucun service CRYPT4 de production n'a été trouvé en ligne. Aucun déploiement, aucun envoi externe, aucun achat.

## Résultat CI et fusion

- PR #12, exécution GitHub Actions `47683946331` sur `fa572b7` : Node 24, service PostgreSQL 16. `npm test` donne 19 réussis, 0 échec, 0 ignoré (test OIDC inclus) et `npm run build` passe. État de la PR : `clean`.
- **Blocage :** la fusion (`PUT /pulls/12/merge`) a de nouveau été refusée par le contrôle de permissions de la session d'agent, avec la même cause que pour la PR #10, et GitHub n'est pas en cause. Pour lever le blocage, il faut soit que Matt ou `takatakca` fusionne la PR #12, soit qu'il autorise explicitement les fusions dans les réglages de permissions de la session. Aucun contournement n'a été tenté (ni auto-merge, ni autre voie). — Taktak
