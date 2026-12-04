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
