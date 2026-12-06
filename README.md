# CRYPT4 · MIMT

Première version de la vitrine bilingue et de l’API CRYPT4. Le formulaire accepte des demandes de démonstration et de partenariat fictives pendant la revue privée. L’API valide les données, persiste la demande et renvoie une référence réutilisable si la même requête est répétée. Le site marque les fonctions Android et de communications comme prévues.

## Vérification locale

Node.js 24 ou supérieur.

```sh
npm test
npm run build
CRYPT4_INTAKE_ENABLED=true npm start
```

Ouvrir http://127.0.0.1:8080. L’API de réception est `POST /v1/public/demo-requests` avec JSON, la même origine et une clé `Idempotency-Key` UUID v4. Les routes `/healthz` et `/readyz` indiquent respectivement l’état du processus et l’accès au schéma.

Le déploiement de revue utilise Worker et D1. L’adaptateur Node désactive par défaut les soumissions et choisit sa base ainsi :

- **Production (Coolify) : PostgreSQL uniquement.** Fournir `DATABASE_URL=postgres://utilisateur:motdepasse@hôte:5432/base` (options : `sslmode=disable|require|verify-full`, `sslrootcert=/chemin/ca.pem`, `pool_max=5`). Les migrations `drizzle/postgres/` s’appliquent au démarrage sous verrou consultatif et sont tracées dans `crypt4_schema_migrations`. Avec `NODE_ENV=production` (valeur du Dockerfile), le service refuse de démarrer sans `DATABASE_URL`. MongoDB n’est pas pris en charge.
- **Développement et tests : SQLite** (`CRYPT4_DATABASE`, par défaut `data/crypt4.sqlite`), hors production seulement.

Avec Coolify, construire à partir du Dockerfile, relier le service au PostgreSQL auto-hébergé de Coolify par `DATABASE_URL` (variable secrète, jamais dans le dépôt), établir `CRYPT4_ORIGIN` à l’origine HTTPS publiée et garder la réception derrière l’accès privé pendant les essais. La route `/readyz` vérifie l’accès au schéma et peut servir de contrôle de déploiement.

Les tests PostgreSQL (`test/postgres.test.js`) s’exécutent quand `CRYPT4_TEST_DATABASE_URL` désigne une base jetable : son schéma `public` est supprimé et recréé. GitHub Actions fournit un service `postgres:16` à cette fin.

Avant la collecte publique, compléter le parcours opérateur, les limites d’abus, la politique de conservation et la validation de la confidentialité. Le prochain lot produit couvre l’inscription CRYPT4 chez TAKATAK, l’isolation par entreprise et le pilote Android. La vitrine et les services téléphoniques existants de MIMT suivent leur propre cycle de publication.

## Transparence sécurité

Le centre de transparence bilingue est disponible à `/securise/securite/` et `/en/secure/security/`. Il distingue les contrôles présents dans le code des fonctions qui ne sont pas encore disponibles en production. Voir `docs/COMPETITOR-CRYPTCOM.md` pour l'analyse du concurrent direct.

## Espace et accès

Les routes `/espace/` et `/en/workspace/` utilisent OIDC avec TAKATAK, PKCE S256 et un rappel `/auth/callback`. Enregistrer un client distinct par environnement. Fournir `CRYPT4_AUTH_ORIGIN`, `TAKATAK_ISSUER`, `TAKATAK_CLIENT_ID` et, pour un client confidentiel, `TAKATAK_CLIENT_SECRET`. Pour Node, l’origine est reprise de `CRYPT4_ORIGIN`. Les sessions de l’espace durent huit heures. L’API `GET /v1/session/context` montre les autorisations en vigueur.

L’identité reconnue par TAKATAK ne suffit pas pour accéder aux organisations. Le rôle doit être accordé localement au couple émetteur et sujet vérifié. L’opérateur CRYPT4 est distinct de l’administrateur d’une organisation. Seul l’opérateur accède aux demandes saisies sur la vitrine et peut les traiter.

L’administration des accès est disponible depuis le conteneur avec `node scripts/access.mjs`, et `DATABASE_URL` (PostgreSQL, production) ou `CRYPT4_DATABASE` (SQLite, développement). Les commandes `organization`, `member`, `operator`, `revoke-member` et `revoke-operator` opèrent sur les autorisations CRYPT4. Sur D1, appliquer les attributions par l’accès administrateur à la base, hors de l’API publique. Éviter toute attribution par courriel ou par nom affiché. Les tests OIDC utilisent un émetteur de test et ne remplacent pas une connexion réelle à TAKATAK.

## Connexions à l’espace

L’espace FR/EN affiche le nombre de sessions actives du compte et permet de
déconnecter les autres sessions CRYPT4 en conservant la session courante.
`GET /v1/session/summary` retourne uniquement ce nombre.
`POST /v1/session/revoke-others` exige une session valide et une requête de même
origine. La révocation concerne uniquement le couple émetteur/sujet connecté.
Les sessions expirées ne sont pas comptées. Aucun jeton ou identifiant interne
de session n’est affiché. Cette action ne révoque pas les appareils Matrix,
les clés de messagerie ou les sessions globales TAKATAK.

Les vérifications web GitHub exécutent les tests et la compilation sans accès
au serveur MIMT. Cette évolution ne déclenche aucun déploiement de production.
