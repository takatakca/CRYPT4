# 2026-12-07 — Loi 25, langues et couche commerciale (cadre légitime)

**Signé :** Taktak
**Branche :** `feature/loi25-langues-commerce` (depuis `main` @ `e54cfb7`)

## Cadre

CRYPT4 est développé comme produit **légitime** de sécurité et de vie privée d'entreprise, vendu ouvertement, à des fins licites seulement. Les fonctions d'évasion / anti-forensiques (changement d'IMEI, effacement destiné à détruire des preuves, déguisement d'application, coupure des mises à jour de sécurité, relais/IP anti-surveillance, changeur de voix) sont **hors cadre et ne sont ni décrites ni implémentées**. La sécurité d'appareil décrite est de la gestion d'entreprise standard (profil de travail par NIP, effacement à distance en cas de perte/vol, pare-feu, mises à jour contrôlées par l'administrateur). L'entente d'utilisation inscrit « usages légitimes seulement ».

## Ce qui est fait (code, cette passe)

- **Loi 25** : politique de confidentialité FR/EN/ES (`/securise/confidentialite/`, `/en/secure/privacy/`, `/es/seguro/privacidad/`), responsable **Pierre Lévesque** (`confidentialite@mimt.ca`), consentement explicite, bannière de témoins (témoins essentiels seulement : langue + session), calendrier de conservation, mention CAI.
- **Droits d'accès / rectification / suppression** : formulaire fonctionnel + endpoint `POST /v1/public/privacy-requests` (idempotent, même origine, consentement requis) stocké dans la nouvelle table `privacy_requests`; accusé SMTP (gaté, voir plus bas).
- **Langues FR/EN/ES** : sélecteur de langue sur toutes les pages, détection de la langue du navigateur à la racine `/` (`negotiateLocale`), choix mémorisé par témoin `crypt4_lang`, essentiel traduit (accueil, pages légales et commerciales).
- **Formulaires** : démo (nom, courriel, téléphone, message), consultation « parler à un consultant » (+ contact de messagerie sécurisée, services d'intérêt, source), partenaire, infolettre — endpoint commun `POST /v1/public/contact`, table `contact_requests`, idempotence + empreinte comme l'intake existant.
- **Couche commerciale** : page d'offres (`/securise/offres/` etc.) avec forfaits **3 et 6 mois** (données mondiales), catalogue de **services cyber** (réponse aux incidents, pentest, évaluation de base, gestion des vulnérabilités, EDR/XDR, pare-feu, courriel, Wi-Fi, formation, sauvegarde/récupération, TI générales), CTA démo + consultation. **Prix fixés par Matt le 2026-12-07 : forfait 3 mois = 1 000 $/mois ; forfait 6 mois = 5 000 $ au total** — valeurs par défaut affichées sur la page d'offres FR/EN/ES (`worker/commerce.js`, `DEFAULT_PRICES`), surchargeables par `CRYPT4_PLAN_3M_PRICE` / `CRYPT4_PLAN_6M_PRICE` ; test `test/commerce.test.js` (prix par défaut dans les 3 langues + surcharge env).
- **EULA Québec/Canada** (`/securise/conditions/` etc.) : licence, usages légitimes seulement, responsabilités de l'utilisateur, sécurité d'appareil d'entreprise (mises à jour **non** désactivées), absence de garantie, limitation de responsabilité, résiliation, droit applicable (Québec/Canada, district de Montréal).
- **Pop-up rabais nouveau client** : affichée une seule fois (localStorage), jamais réaffichée après inscription/fermeture; **ne s'affiche que si** `CRYPT4_NEW_CUSTOMER_DISCOUNT` est fourni (aucune valeur inventée). **Bulle d'aide** fixe en bas à gauche, jamais par-dessus les boutons d'action (ceux-ci sont alignés à gauche dans les formulaires; la bulle remonte au-dessus de la bannière de témoins en mobile).
- **SMTP seulement** : aucun service tiers (aucun Resend/SendGrid/etc. dans le dépôt). Transport SMTP sans dépendance (`scripts/smtp.mjs`, TLS implicite 465 ou STARTTLS 587, AUTH PLAIN). **Envoi désactivé par défaut** : `deliver()` ne fait rien tant que `CRYPT4_SMTP_ENABLED!=="true"` avec une config complète — respecte la règle « aucun envoi externe sans le oui de Matt par item ». Le client Worker ne bundle jamais `node:net/node:tls` : l'accusé est injecté via `env.acknowledge` par `scripts/serve.mjs` (runtime Node) seulement.
- **TAK Auth** : inchangé (OIDC TAKATAK existant), les nouvelles pages s'y rattachent par la navigation.
- **Migration 0002** (`drizzle/0002_commerce.sql` + `drizzle/postgres/0002_commerce.sql`) : tables `contact_requests` et `privacy_requests`, ajoutée aux deux listes de migrations (SQLite `user_version=3`, PostgreSQL `crypt4_schema_migrations`).

## Tests

- Nouveaux tests purs, exécutés **localement** (sans réseau) : `test/forms.test.js` (validation), `test/commerce.test.js` (rendu FR/EN/ES, endpoints, idempotence, origine/consentement, négociation de langue) — 9/9 verts localement.
- Nouveau test d'intégration `test/commerce-routes.test.js` (via `worker/index.js`) — s'exécute en CI (dépend de `jose`).
- **Limite de session** : `npm ci` bloqué (pas de réseau vers le registre), donc les tests qui importent `jose` et la compilation esbuild n'ont pas pu tourner localement. La CI GitHub (`npm ci`, `npm test`, `npm run build`, service `postgres:16`) fait foi — voir le résultat sur la PR.

## Blocages / à fournir (aucune valeur inventée)

1. **Valeurs commerciales** : prix des forfaits FAIT (2026-12-07, Matt) — 3 mois = 1 000 $/mois, 6 mois = 5 000 $ au total ; affichés par défaut sur la page d'offres FR/EN/ES (`worker/commerce.js`, `DEFAULT_PRICES`), surchargeables par `CRYPT4_PLAN_3M_PRICE` / `CRYPT4_PLAN_6M_PRICE`. **Rabais nouveau client : AUCUN (décision Matt 2026-12-07 — ne créer aucun rabais ni code promo ; la mécanique d'inscription reste sans offre de rabais, la pop-up reste masquée).** Ordre de fusion DÉCIDÉ (2026-12-07) : PR #13 fusionnée d'abord (`aa56a68c`) ; PR #12 après résolution du conflit (migration renumérotée 0003).
2. **Config SMTP de production DÉCIDÉE (2026-12-07)** : Gmail SMTP de l'agence (`smtp.gmail.com`, port 587) ; valeurs posées par Taktak directement dans Coolify au déploiement (aucune valeur demandée par courriel). Identifiants = secrets Coolify, jamais dans le dépôt. Activation des accusés par item, comme avant.
3. **Console opérateur** : FAIT — les demandes `contact_requests` et `privacy_requests` s'affichent maintenant dans `/espace/` (sections « Demandes commerciales » et « Demandes Loi 25 »), réservées aux opérateurs, avec l'avancement de statut reçu → en traitement → terminée via `POST /v1/operator/contact/:id/:next` et `/v1/operator/privacy/:id/:next` (même garde opérateur et même origine que l'intake). Test d'intégration `test/operator-console.test.js`.
4. **Chemin D1 : abandonné (décision 2026-12-07)** — PostgreSQL/Coolify seulement ; la migration 0002 s'applique automatiquement au démarrage côté Node/PostgreSQL.
5. **Couche appareil / messagerie E2EE / OS** : non codée dans ce dépôt web/API; reste documentée et marquée « pas encore disponible » (centre de transparence). Déploiement, domaine, TAK Auth de production, paiements et vérification en direct : pris en charge par Taktak.

## Suite proposée

1. Fournir le rabais nouveau client + la config SMTP et activer l'envoi (par item). Prix des forfaits : FAIT (voir ci-dessus). Fusion PR #12 / PR #13 : ordre à décider par Matt.
2. Ajouter l'affichage opérateur des nouvelles demandes dans l'espace.
3. Déploiement par Taktak (Coolify + PostgreSQL + TAK Auth prod + domaine), puis vérification en direct.
