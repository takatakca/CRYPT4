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

Le déploiement de production est PostgreSQL sur Coolify uniquement (aucun chemin Worker/D1). L’adaptateur Node désactive par défaut les soumissions et choisit sa base ainsi :

- **Production (Coolify) : PostgreSQL uniquement.** Fournir `DATABASE_URL=postgres://utilisateur:motdepasse@hôte:5432/base` (options : `sslmode=disable|require|verify-full`, `sslrootcert=/chemin/ca.pem`, `pool_max=5`). Les migrations `drizzle/postgres/` s’appliquent au démarrage sous verrou consultatif et sont tracées dans `crypt4_schema_migrations`. Avec `NODE_ENV=production` (valeur du Dockerfile), le service refuse de démarrer sans `DATABASE_URL`. MongoDB n’est pas pris en charge.
- **Développement et tests : SQLite** (`CRYPT4_DATABASE`, par défaut `data/crypt4.sqlite`), hors production seulement.

Avec Coolify, construire à partir du Dockerfile, relier le service au PostgreSQL auto-hébergé de Coolify par `DATABASE_URL` (variable secrète, jamais dans le dépôt), établir `CRYPT4_ORIGIN` à l’origine HTTPS publiée et garder la réception derrière l’accès privé pendant les essais. La route `/readyz` vérifie l’accès au schéma et peut servir de contrôle de déploiement.

Les tests PostgreSQL (`test/postgres.test.js`) s’exécutent quand `CRYPT4_TEST_DATABASE_URL` désigne une base jetable : son schéma `public` est supprimé et recréé. GitHub Actions fournit un service `postgres:16` à cette fin.

Avant la collecte publique, compléter le parcours opérateur, les limites d’abus, la politique de conservation et la validation de la confidentialité. Le prochain lot produit couvre l’inscription CRYPT4 chez TAKATAK, l’isolation par entreprise et le pilote Android. La vitrine et les services téléphoniques existants de MIMT suivent leur propre cycle de publication.

## Transparence sécurité

Le centre de transparence bilingue est disponible à `/securise/securite/` et `/en/secure/security/`. Il distingue les contrôles présents dans le code des fonctions qui ne sont pas encore disponibles en production. Voir `docs/COMPETITOR-CRYPTCOM.md` pour l'analyse du concurrent direct.

## Limite d’abus de la réception

Chaque adresse client peut créer au plus `CRYPT4_INTAKE_RATE_MAX` nouvelles demandes (5 par défaut) par fenêtre de `CRYPT4_INTAKE_RATE_WINDOW_SECONDS` secondes (600 par défaut). Au-delà, l’API répond `429 rate_limited` avec `Retry-After`. Une requête déjà acceptée peut toujours être répétée avec la même clé d’idempotence. Seule une empreinte SHA-256 de l’adresse est conservée (table `intake_attempts`), et elle est purgée dès qu’elle sort de la fenêtre. Si le stockage de la limite est indisponible, la demande est refusée (`503`).

L’adresse vient de `CF-Connecting-IP` pour le Worker. L’adaptateur Node supprime les en-têtes d’adresse fournis par le client et utilise l’adresse TCP, ou, avec `CRYPT4_TRUSTED_PROXY_HOPS=n`, la n-ième entrée de `X-Forwarded-For` en partant de la droite. **Sur Coolify (Traefik devant le service), fixer `CRYPT4_TRUSTED_PROXY_HOPS=1`**, sinon tous les clients partagent la même limite. Côté PostgreSQL, la migration `drizzle/postgres/0003_intake_rate_limit.sql` s’applique automatiquement au démarrage.

## Espace et accès

Les routes `/espace/` et `/en/workspace/` utilisent OIDC avec TAKATAK, PKCE S256 et un rappel `/auth/callback`. Enregistrer un client distinct par environnement. Fournir `CRYPT4_AUTH_ORIGIN`, `TAKATAK_ISSUER`, `TAKATAK_CLIENT_ID` et, pour un client confidentiel, `TAKATAK_CLIENT_SECRET`. Pour Node, l’origine est reprise de `CRYPT4_ORIGIN`. Par défaut, les endpoints OIDC (`authorization_endpoint`, `token_endpoint`, `jwks_uri`) doivent partager exactement l’origine HTTPS de `TAKATAK_ISSUER`. Si le fournisseur utilise d’autres origines, les ajouter explicitement dans `TAKATAK_ALLOWED_ENDPOINT_ORIGINS` (liste séparée par des virgules d’origines HTTPS exactes, sans chemin ni barre oblique finale), après confirmation de l’opérateur. Une valeur invalide ou un endpoint non autorisé fait échouer la connexion en mode fermé. Les requêtes Discovery, token et JWKS sont sans cache; les redirections d’endpoints sont refusées. Les sessions de l’espace durent huit heures. L’API `GET /v1/session/context` montre les autorisations en vigueur.

L’identité reconnue par TAKATAK ne suffit pas pour accéder aux organisations. Le rôle doit être accordé localement au couple émetteur et sujet vérifié. L’opérateur CRYPT4 est distinct de l’administrateur d’une organisation. Seul l’opérateur accède aux demandes saisies sur la vitrine et peut les traiter.

L’administration des accès est disponible depuis le conteneur avec `node scripts/access.mjs`, et `DATABASE_URL` (PostgreSQL, production) ou `CRYPT4_DATABASE` (SQLite, développement). Les commandes `organization`, `member`, `operator`, `revoke-member` et `revoke-operator` opèrent sur les autorisations CRYPT4. Appliquer les attributions par l’accès administrateur à la base (PostgreSQL), hors de l’API publique. Éviter toute attribution par courriel ou par nom affiché. Les tests OIDC utilisent un émetteur de test et ne remplacent pas une connexion réelle à TAKATAK.

## Administration d’organisation (org_admin)

Un administrateur d’organisation actif (rôle `org_admin`, organisation `active`) gère son organisation depuis `/espace/` ou `/en/workspace/`, sans passer par l’opérateur :

- **Membres :** liste des accès actifs et retrait d’accès (`POST /v1/org/:id/members/revoke`). On ne peut pas retirer son propre accès, et l’organisation garde toujours au moins un administrateur, y compris en cas de retraits simultanés (garde dans la requête, puis vérification après coup).
- **Invitations :** création d’un lien à usage unique pour un membre ou un administrateur (`POST /v1/org/:id/invitations`). Le lien n’est affiché qu’une fois, expire au bout de 7 jours et n’est stocké que sous forme d’empreinte SHA-256. Au plus 50 invitations en attente par organisation, et chaque invitation peut être annulée.
- **Acceptation :** la personne invitée se connecte avec TAKATAK, ouvre le lien, puis confirme (`POST /v1/invitations/redeem`). Accepter une invitation ne rétrograde jamais un administrateur existant, et elle ne fonctionne pas si l’organisation est suspendue.
- **Journal d’activité** par organisation (table `org_audit`) : création, annulation et acceptation d’invitation, retrait d’accès.

Tous ces appels exigent une session valide et une requête de même origine. Un non-administrateur ou une autre organisation reçoit `404`. La migration `0004_org_admin` (SQLite et PostgreSQL) ajoute les tables `invitations` et `org_audit`, couvertes par `/readyz`. L’opérateur et `scripts/access.mjs` restent la voie de création des organisations et du premier administrateur.

## Alertes d’organisation et invitation par code QR

**Alertes :** un administrateur d’organisation publie depuis l’espace une alerte « information » ou « urgent » (titre de 120 caractères au plus, message de 1000 au plus, durée de 1 à 720 heures, 72 par défaut ; 20 alertes actives au maximum). Tous les membres actifs la voient en tête de leur espace, les urgentes d’abord, et par `GET /v1/session/alerts` (JSON, pour le futur client mobile). L’alerte expire seule ou peut être retirée. Publication et retrait sont inscrits au journal d’activité. Les organisations suspendues et les non-membres ne voient rien. **Aucun envoi externe** (ni courriel, ni SMS, ni notification poussée). Migration `0005_org_alerts` : table `org_alerts`, couverte par `/readyz`, et élargissement de la contrainte d’actions de `org_audit` (reconstruction de la table sous SQLite, remplacement de la contrainte sous PostgreSQL).

**Code QR :** la page qui affiche une nouvelle invitation montre aussi le lien sous forme de code QR (SVG intégré, aucune ressource externe), avec la même règle d’usage unique et la même expiration. L’encodeur `worker/qr.js` est sans dépendance (ISO/IEC 18004, mode octet, niveau M, versions 1 à 10). Il est vérifié par des tests JS et, hors CI, par `scripts/verify-qr.py`, qui décode les codes avec OpenCV.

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
