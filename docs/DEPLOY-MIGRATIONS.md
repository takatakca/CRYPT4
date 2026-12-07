# CRYPT4 — Migrations et vérification avant déploiement

Signé : Taktak · 2026-12-07

Source canonique unique des migrations : le dossier `drizzle/`.
- SQLite (dév/tests) : `drizzle/0000_intake.sql`, `0001_workspace.sql`, `0002_commerce.sql`.
- PostgreSQL (production) : `drizzle/postgres/` (mêmes versions, syntaxe PostgreSQL).

Les deux listes sont tenues identiques dans `scripts/sqlite.mjs` et `scripts/postgres.mjs`; un test (`test/migrations-consistency.test.js`) échoue si elles divergent ou si un fichier manque dans l'un des deux dialectes. Ne jamais recopier le SQL ailleurs : une seule source.

## Migration 0002 (commerce + Loi 25)

Ajoute les tables `contact_requests` et `privacy_requests` (demandes démo/consultation/partenaire/infolettre et demandes d'accès/rectification/suppression). Déjà présente dans les deux dialectes et vérifiée en CI (service `postgres:16`, 29 tests verts).

## Production — PostgreSQL sur Coolify (chemin canonique, règle en vigueur)

Rien de spécial à faire pour 0002 : les migrations `drizzle/postgres/` **s'appliquent automatiquement au démarrage**, sous verrou consultatif PostgreSQL, et sont tracées dans la table `crypt4_schema_migrations`. Au prochain démarrage du service avec le nouveau code, 0002 s'applique une fois.

Vérification après déploiement :
1. `GET /readyz` → doit répondre 200 « prêt ». La sonde touche maintenant les quatre tables requises (`workspace_sessions`, `intake`, `contact_requests`, `privacy_requests`) : si la migration 0002 n'est pas appliquée, une table manque et `/readyz` répond 503. Un `/readyz` vert prouve donc que 0002 est en place.
2. Dans la base : `SELECT version, name FROM crypt4_schema_migrations ORDER BY version;` → doit lister les versions 1, 2 et 3 (`0002_commerce.sql`).
3. Contrôle d'existence : `SELECT to_regclass('public.contact_requests'), to_regclass('public.privacy_requests');` → deux tables non nulles.

Pré-requis inchangés : `DATABASE_URL` (secret Coolify, jamais dans le dépôt), `CRYPT4_ORIGIN`, et les variables OIDC TAKATAK. MongoDB non pris en charge. Avec `NODE_ENV=production`, le service refuse de démarrer sans `DATABASE_URL`.

## Note sur « Worker / D1 »

Il n'existe **aucune** configuration Cloudflare Worker/D1 dans ce dépôt (pas de `wrangler.toml`, pas de dossier de migrations D1, dépendances = `jose` + `esbuild` seulement). Le déploiement de production visé par la règle permanente est **PostgreSQL sur Coolify uniquement**; c'est le chemin ci-dessus. Le `worker/index.js` est un gestionnaire de style Worker servi par Node (`scripts/serve.mjs` / `scripts/http.mjs`), pas un déploiement Cloudflare.

Si un jour un chemin D1 de revue est réellement voulu (décision de Matt — en tension avec la règle « PostgreSQL seulement »), l'appliquer **sans dupliquer le SQL** : pointer `wrangler` sur la source canonique SQLite existante.

```toml
# wrangler.toml (exemple, à créer seulement si D1 est décidé)
# name = "crypt4"
# main = "dist/worker.js"
# [[d1_databases]]
#   binding = "DB"
#   database_name = "crypt4"
#   database_id = "<id>"
# [migrations]
#   dir = "drizzle"   # réutilise drizzle/0000..0002 (SQLite), source unique
```

Puis, par l'accès administrateur à la base (hors API publique) :

```sh
# npx wrangler d1 migrations list crypt4
# npx wrangler d1 migrations apply crypt4
```

Les fichiers `drizzle/*.sql` sont compatibles SQLite/D1; les lignes `--> statement-breakpoint` sont des commentaires SQL. Les sous-dossiers `drizzle/postgres/` et `drizzle/meta/` ne sont pas des migrations D1 et sont ignorés par `[migrations].dir = "drizzle"` (fichiers de premier niveau seulement). Vérifier ensuite avec `wrangler d1 execute crypt4 --command "SELECT name FROM sqlite_master WHERE type='table';"`.

**Je n'exécute aucun déploiement ni aucune migration en direct depuis ma session** — ces commandes sont pour TAKATAK, après la fusion.
