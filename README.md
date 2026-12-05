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

Le déploiement de revue utilise Worker et D1. L’adaptateur Node utilise SQLite et désactive par défaut les soumissions. Avec Coolify, construire à partir du Dockerfile, monter un volume persistant accessible à l’utilisateur Node sur `/app/data`, établir `CRYPT4_ORIGIN` à l’origine HTTPS publiée et garder la réception derrière l’accès privé pendant les essais. La route de disponibilité peut être utilisée comme contrôle de déploiement.

Avant la collecte publique, compléter le parcours opérateur, les limites d’abus, la politique de conservation et la validation de la confidentialité. Le prochain lot produit couvre l’inscription CRYPT4 chez TAKATAK, l’isolation par entreprise et le pilote Android. La vitrine et les services téléphoniques existants de MIMT suivent leur propre cycle de publication.

## Espace et accès

Les routes `/espace/` et `/en/workspace/` utilisent OIDC avec TAKATAK, PKCE S256 et un rappel `/auth/callback`. Enregistrer un client distinct par environnement. Fournir `CRYPT4_AUTH_ORIGIN`, `TAKATAK_ISSUER`, `TAKATAK_CLIENT_ID` et, pour un client confidentiel, `TAKATAK_CLIENT_SECRET`. Pour Node, l’origine est reprise de `CRYPT4_ORIGIN`. Les sessions de l’espace durent huit heures. L’API `GET /v1/session/context` montre les autorisations en vigueur.

L’identité reconnue par TAKATAK ne suffit pas pour accéder aux organisations. Le rôle doit être accordé localement au couple émetteur et sujet vérifié. L’opérateur CRYPT4 est distinct de l’administrateur d’une organisation. Seul l’opérateur accède aux demandes saisies sur la vitrine et peut les traiter.

L’administration SQLite est disponible depuis le conteneur avec `node scripts/access.mjs` et `CRYPT4_DATABASE` pointant vers la base du service. Les commandes `organization`, `member`, `operator`, `revoke-member` et `revoke-operator` opèrent sur les autorisations CRYPT4. Sur D1, appliquer les attributions par l’accès administrateur à la base, hors de l’API publique. Éviter toute attribution par courriel ou par nom affiché. Les tests OIDC utilisent un émetteur de test et ne remplacent pas une connexion réelle à TAKATAK.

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
