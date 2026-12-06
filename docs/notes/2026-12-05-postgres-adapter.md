# 2026-12-05 — Persistance PostgreSQL (Node / Coolify)

**Signé :** Taktak
**Branche :** `feature/postgres-persistence` (depuis `main` @ `7c0d3e4`)

## Ce qui change

- `scripts/postgres.mjs` : client PostgreSQL sans dépendance (protocole v3) qui expose la même interface que D1 et `scripts/sqlite.mjs` (`prepare().bind().run/first/all`). Le code de `worker/` n’a pas changé.
  - Authentification SCRAM-SHA-256 (défaut de PostgreSQL 16), MD5 ou mot de passe simple.
  - TLS : `sslmode=disable` (défaut, réseau interne Coolify), `require` (chiffré, certificat non vérifié, comme libpq) ou `verify-full` (+ `sslrootcert`).
  - Pool borné (`pool_max`, 5 par défaut, plafonné à 20), connexions mortes écartées et recréées.
  - Les entiers `int2/int4/int8` sont rendus comme nombres JavaScript (horodatages en ms, `COUNT(*)`). Une valeur hors de la plage sûre lève une erreur au lieu d’être tronquée.
- `drizzle/postgres/` : schéma équivalent à `drizzle/*.sql`, avec `BIGINT` pour les horodatages en millisecondes et deux index ajoutés (`workspace_sessions (issuer, subject)` et `login_attempts (expires_at)`).
- Migrations au démarrage, dans une transaction sous `pg_advisory_xact_lock`, tracées dans `crypt4_schema_migrations`. Un schéma plus récent que l’application est refusé.
- `scripts/serve.mjs` : PostgreSQL si `DATABASE_URL` est défini. Avec `NODE_ENV=production` et sans `DATABASE_URL`, le service s’arrête avec un message clair, sans repli sur SQLite.
- `scripts/access.mjs` : fonctionne avec `DATABASE_URL` ou `CRYPT4_DATABASE`. `unixepoch()` (propre à SQLite) est remplacé par un horodatage lié.
- CI : service `postgres:16`. Dans GitHub Actions, l’absence de base fait échouer les tests PostgreSQL au lieu de les ignorer.

## Vérifié dans la session (PostgreSQL 16 local, Node 22)

| Contrôle | Résultat |
|---|---|
| Migrations, 3 démarrages simultanés | appliquées une seule fois (v1, v2) |
| Schéma plus récent (v99) | démarrage refusé |
| 20 soumissions simultanées, même clé d’idempotence | 1 × 202, 19 × 200, une seule ligne, même reçu |
| Même clé, contenu différent | 409 |
| État de connexion, 10 consommations simultanées | une seule réussit ; un état expiré n’est jamais consommé |
| Sessions : décompte, expiration, autre émetteur, révocation des autres, déconnexion | identique à SQLite |
| `serve.mjs` en production sans `DATABASE_URL` | refus, code de sortie 1 |
| `serve.mjs` en production avec `DATABASE_URL` | `/healthz` et `/readyz` répondent 200 |
| TLS `require` / `verify-full` + CA | `pg_stat_ssl.ssl = true` |
| `verify-full` sans CA (auto-signé) | refusé |
| Mauvais mot de passe | refusé (`28P01`) |
| Redémarrage du serveur PostgreSQL | requête suivante réussie (reconnexion) |
| `scripts/access.mjs` sur PostgreSQL | création, mise à jour, révocation ; code 1 si aucune ligne visée |

## Limites et blocages notés

- **Paquets npm inaccessibles dans la session** (`npm ci` refusé, pas de réseau vers le registre). Conséquences :
  1. Le client PostgreSQL est écrit dans le dépôt au lieu d’utiliser `pg` (node-postgres). Il couvre seulement ce dont CRYPT4 a besoin. **Recommandation :** remplacer par `pg` quand les installations seront possibles. Seul `scripts/postgres.mjs` changerait, son interface restant la même.
  2. Le test OIDC (`test/workspace.test.js`, qui dépend de `jose`) n’a pas pu tourner localement. La CI GitHub le couvre.
- Node 22 en local contre Node 24 en CI et dans le Dockerfile : la CI fait foi.
- **Rien n’a été déployé.** Aucun service PostgreSQL Coolify n’a été relié ou vérifié, aucune variable de production n’a été créée et aucun message externe n’a été envoyé. Les blocages 2 à 5 de `docs/STATUS-HANDOFF.md` restent ouverts.

## Suite proposée

1. Fusionner après une CI verte.
2. Côté Coolify (geste humain ou accès confirmé) : créer la ressource PostgreSQL auto-hébergée, injecter `DATABASE_URL` comme secret dans le service CRYPT4, puis vérifier `/readyz`. Sauvegarde et restauration à prouver avant toute donnée réelle.
3. Passer ensuite au blocage 2 (client OIDC TAKATAK de production).

## Résultat CI et blocage

- PR #10, exécution GitHub Actions `47605489318` sur `061499a` : Node 24, service `postgres:16` (16.16). `npm test` donne 15 réussis, 0 échec, 0 ignoré (le test OIDC avec `jose` réel est inclus) et `npm run build` passe.
- **Blocage :** la fusion de la PR #10 dans `main` a été refusée dans la session (permission). Elle reste à faire par Matt. — Taktak
