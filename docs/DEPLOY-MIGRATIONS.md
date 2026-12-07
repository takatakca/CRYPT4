# CRYPT4 — Migrations et vérification avant déploiement

Signé : Taktak · 2026-12-07

Source canonique unique des migrations : le dossier `drizzle/`.
- SQLite (dév/tests) : `drizzle/0000_intake.sql`, `0001_workspace.sql`, `0002_commerce.sql`, `0003_intake_rate_limit.sql`.
- PostgreSQL (production) : `drizzle/postgres/` (mêmes versions, syntaxe PostgreSQL).

Les deux listes sont tenues identiques dans `scripts/sqlite.mjs` et `scripts/postgres.mjs`; un test (`test/migrations-consistency.test.js`) échoue si elles divergent ou si un fichier manque dans l'un des deux dialectes. Ne jamais recopier le SQL ailleurs : une seule source.

## Migration 0002 (commerce + Loi 25)

Ajoute les tables `contact_requests` et `privacy_requests` (demandes démo/consultation/partenaire/infolettre et demandes d'accès/rectification/suppression). Déjà présente dans les deux dialectes et vérifiée en CI (service `postgres:16`, 29 tests verts).

## Migration 0003 (limitation d'abus de la réception)

Ajoute la table `intake_attempts` (empreinte SHA-256 salée de l'adresse client + clé d'idempotence, purgée hors fenêtre) pour la limite de 5 nouvelles demandes par 10 minutes par adresse. Renumérotée 0003 après la fusion de la PR #13 (0002 = commerce). Présente dans les deux dialectes ; vérifiée en CI sur la PR #12.

## Production — PostgreSQL sur Coolify (chemin canonique, règle en vigueur)

Rien de spécial à faire pour 0002 et 0003 : les migrations `drizzle/postgres/` **s'appliquent automatiquement au démarrage**, sous verrou consultatif PostgreSQL, et sont tracées dans la table `crypt4_schema_migrations`. Au prochain démarrage du service avec le nouveau code, 0002 et 0003 s'appliquent une fois.

Vérification après déploiement :
1. `GET /readyz` → doit répondre 200 « prêt ». La sonde touche les cinq tables requises (`workspace_sessions`, `intake`, `contact_requests`, `privacy_requests`, `intake_attempts`) : si une migration (0002 ou 0003) n'est pas appliquée, sa table manque et `/readyz` répond 503. Un `/readyz` vert prouve donc que 0002 **et** 0003 sont en place.
2. Dans la base : `SELECT version, name FROM crypt4_schema_migrations ORDER BY version;` → doit lister les versions 1, 2, 3 et 4 (`0002_commerce.sql`, `0003_intake_rate_limit.sql`).
3. Contrôle d'existence : `SELECT to_regclass('public.contact_requests'), to_regclass('public.privacy_requests'), to_regclass('public.intake_attempts');` → trois tables non nulles.

Pré-requis inchangés : `DATABASE_URL` (secret Coolify, jamais dans le dépôt), `CRYPT4_ORIGIN`, et les variables OIDC TAKATAK. MongoDB non pris en charge. Avec `NODE_ENV=production`, le service refuse de démarrer sans `DATABASE_URL`.

## Chemin D1 : abandonné (décision 2026-12-07)

PostgreSQL sur Coolify **seulement** — règle d'architecture permanente. Il n'existe **aucune** configuration Cloudflare Worker/D1 dans ce dépôt (pas de `wrangler.toml`, pas de dossier de migrations D1, dépendances = `jose` + `esbuild` seulement). Le `worker/index.js` est un gestionnaire de style Worker servi par Node (`scripts/serve.mjs` / `scripts/http.mjs`), pas un déploiement Cloudflare. Ne pas créer de chemin D1.

**Je n'exécute aucun déploiement ni aucune migration en direct depuis ma session** — ces commandes sont pour TAKATAK, après la fusion.
