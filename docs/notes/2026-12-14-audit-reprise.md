# CRYPT4 — Audit complet de reprise — 2026-12-14

**Signé :** Taktak — audit en mode Chat via connecteurs GitHub et Google Drive.
**Périmètre :** README, handoff, commits récents, PR ouvertes, issues ouvertes, notes Drive CRYPT4, comparaison des sources et état des preuves.
**Règles respectées :** aucune fusion, aucun déploiement, aucun changement de production, aucun achat, aucun secret consulté ou modifié, aucun courriel.

## Résumé exécutif

- Dépôt confirmé : https://github.com/takatakca/CRYPT4 (public; accès GitHub admin/push).
- Branche principale exacte au début de cette passe : `main = 1b60e8a7a62fc24010097fcf2c7198d3818a6596`.
- README relu (blob `43e4b39bff62d2279191d837a5656ca9938577ca`). Production documentée : PostgreSQL sur Coolify seulement; SQLite dev/tests seulement; intake désactivé par défaut; Android/communications restent présentés comme prévus/laboratoire.
- `docs/STATUS-HANDOFF.md` relu (blob `22d154e5d4a2dd9e504c4a9cc06bce70c6e61de3`). Son en-tête et sa tête vérifiée restent périmés (6 décembre / ancien SHA); les addenda plus récents ne réconcilient pas encore l'ensemble des PR #15–#20.
- 6 PR ouvertes (#15–#20), aucune fusionnée; #20 est brouillon. GitHub ne retourne aucune issue ouverte.
- Actions : #15, #17, #18, #19 et #20 ont chacune une exécution `pull_request` SUCCESS sur leur SHA exact. #16 est documentation seulement et aucun workflow PR n'est retourné.
- Les notes Drive propres à CRYPT4 retrouvées et lues individuellement : 13 fichiers (liste ci-dessous). Le document canonique « NOTE CRYPT4 — 2026-12-09 (c) » est la note de consolidation à mettre à jour. Aucun miroir Drive de la note OIDC du 14 décembre n'était présent dans les résultats CRYPT4.

## GitHub — état vérifié

### Branche et commits récents

- `refs/heads/main` relu directement : `1b60e8a7a62fc24010097fcf2c7198d3818a6596`.
- Commit `1b60e8a7` : « docs(crypt4): append Dec 11 read-only relaunch audit »; changement documentaire, pas une livraison applicative.
- Commit antérieur `5d3fe5d7` : « docs(crypt4): record Dec 10 audit and blockers »; changement documentaire.
- Commit `35217dc4` : précédent audit documentaire du 10 décembre.
- La note Drive du 11 décembre avait encore identifié 5d3fe5d comme dernière tête; le commit 1b60e8a est depuis devenu la tête réelle.
- README et handoff relus directement sur main. Le handoff comporte toujours des sections historiques datées 6–11 décembre et n'est pas un registre fiable à lui seul pour l'état actuel des PR.

### PR ouvertes — vérification individuelle

| PR | État GitHub / branche | CI exacte | Réconciliation / réserve |
|---|---|---|---|
| #15 — Law 25 retention/destruction | OPEN, non fusionnée; head `cb9a361e5bba4833bd2321ffdec405ebb09d31ad`; base `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`; 9 fichiers, +310/-0; mergeable=true | run `48727768000`, `pull_request`, completed/success sur le head exact | Base ancienne par rapport à main. Purge des tables durables et endpoint de cron `/v1/ops/retention`; `CRYPT4_RETENTION_DAYS` et `CRYPT4_OPS_TOKEN` restent non configurés/owner-controlled. La purge d'âge touche aussi les demandes non traitées. Ne pas fusionner sans oui explicite de Matt. |
| #16 — Threema Work competitor analysis | OPEN, non fusionnée; head `d1bc7cbf4896b922ad813d67e3dd470f5637079e`; base `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`; 3 fichiers, +131/-3; mergeable=true | Aucun workflow pull_request retourné | Docs seulement. Base ancienne. Ne pas qualifier CI de verte. |
| #17 — Organization self-service admin / migration 0004 | OPEN, non fusionnée; head `2a342ab946f3f75939ec99cdb4520e7371346fd6`; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; 15 fichiers, +578/-9; mergeable=true | run `48890991980`, completed/success sur le head exact | Console org_admin, membres, invitations à usage unique, journal d'audit, garde dernier administrateur. Aucun test réel OIDC/production ni déploiement. |
| #18 — Android managed configuration | OPEN, non fusionnée; head `9022bf9b9271d36051c93879991768872d120ee0`; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; 14 fichiers, +436/-1; mergeable=true | run `48901274532`, completed/success sur le head exact | Profil EMM/MDM, six restrictions, tests Kotlin. Pas de téléphone réel ni de console EMM réelle; reste laboratoire. |
| #19 — Organization alerts / QR | OPEN, non fusionnée; head `ccc800e4158aef1b8ae3185d49ba356cb159a8b5`; base = branche `feature/org-admin-console` / head #17 `2a342ab946f3f75939ec99cdb4520e7371346fd6`; 19 fichiers, +797/-10; mergeable=true | run `48903342033`, completed/success sur le head exact | Alertes organisation et QR. PR empilée sur #17; dépend de migration 0004 et org_admin. Après décision sur #17, rebaser #19 sur main. Aucun email/SMS/push externe dans le code décrit. |
| #20 — TAKATAK OIDC endpoint-origin hardening | OPEN, brouillon; head `6e3a33e67066b9d52c44c10ff985d21a5c00117e`; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; 5 fichiers, +145/-9; mergeable=true | run `49272482495`, completed/success sur le head exact | Restreint authorization/token/JWKS aux origines HTTPS approuvées; allowlist explicite et règles no-store/redirect. Description initiale disait CI en attente, mais Actions confirme désormais SUCCESS. Brouillon; aucun OIDC production vérifié. |

**Important :** le champ GitHub `mergeable=true` n'est pas une approbation et ne prouve pas une validation contre la tête courante. #15 et #16 ont une base périmée. #19 est empilée sur #17. Aucune fusion n'a été faite.

### Issues

Recherche GitHub limitée au dépôt `takatakca/CRYPT4`, filtre `state=open` : zéro résultat. Les anciennes notes mentionnant aucune issue ouverte concordent sur ce point.

## README — faits techniques et limites

- Production Node/Coolify : PostgreSQL uniquement via `DATABASE_URL`; production refuse de démarrer sans cette variable.
- SQLite limité au développement/tests; MongoDB interdit.
- Migrations PostgreSQL auto-appliquées au démarrage avec verrou consultatif et journal `crypt4_schema_migrations`.
- Intake public désactivé par défaut; les demandes de démo/partenariat sont décrites comme fictives pendant la revue privée.
- Limitation d'abus : 5 nouvelles demandes par fenêtre de 600 secondes par adresse par défaut; fail-closed si stockage indisponible; proxy Coolify documenté avec `CRYPT4_TRUSTED_PROXY_HOPS=1`.
- OIDC TAKATAK / PKCE et rôles d'organisation : implémentés côté code et tests synthétiques; ne remplacent pas une inscription client et un parcours réel de production.
- Le README sur main décrit toujours Android et les communications comme prévues. Les PR Android et alertes restent non fusionnées et au niveau laboratoire.
- E2EE : document de conception, pas une implémentation auditée/production.
- La CI GitHub ne déploie pas la production.

## Google Drive — réconciliation des notes

Dossier de référence : « 00 — Opérations TAKATAK », ID `11B5CeNU_lZgO2VFA_fzejoLJNkSZdnv-`. Recherche Drive `CRYPT4` et pagination du dossier effectuées. Les 13 fichiers propres à CRYPT4 ci-dessous ont été ouverts et lus individuellement :

1. `NOTE CRYPT4 — 2026-12-09 (c) — Audit du site public et état Loi 25` — ID `1EdNUZqx_Q7ZMo4bmj2Q_tHvxmuAWy_hHQKYFMLBPXFY` (document canonique).
2. `NOTE-CRYPT4-2026-12-09b-etat-blocages-concurrent.md` — ID `1L-RqYuxENSvGmwsdfTV6ND-EoS9KkO-T`.
3. `NOTE-CRYPT4-2026-12-07-loi25-commerce.md` — ID `130BfUueIRpGoDvbzsGj79CYXZvr9AbOW`.
4. `NOTE-CRYPT4-2026-12-11-retention-cron.md` — ID `1NaaqUdNdjLRO31AGwNvk6S6ZUB53JNE9`.
5. `NOTE-CRYPT4-2026-12-11c-alertes-qr.md` — ID `1KGj-n78BlfhceDFFQY34oGOvJgle5hTJ`.
6. `NOTE-CRYPT4-2026-12-11b-android-config-geree.md` — ID `1RGrEj7y1-bnjzx1rVvqGhous6x2mJ30r`.
7. `NOTE-CRYPT4-2026-12-11-console-admin-0004.md` — ID `1o4lrAIDyLl6EHLWxPBuIYueRRlPmU_KB`.
8. `NOTE-CRYPT4-2026-12-09-retention-loi25.md` — ID `1C9xIYbwmlRn_f_7ggYQXQUPSWVxtWIIf`.
9. `NOTE-CRYPT4-2026-12-08-fusion-PR14.md` — ID `1mitHHIt1tOb3g5kE2AgWiUEUvUrRHgWo`.
10. `NOTE-CRYPT4-2026-12-07c-e2ee-migrations.md` — ID `15Om8fSRRFgPDhTPeR5msSfIY-WqM-oVD`.
11. `NOTE-CRYPT4-2026-12-07b-console-operateur.md` — ID `1161vXSQZumhMGTNLHgaKRNsebbc8owGy`.
12. `NOTE-CRYPT4-2026-12-07d-readyz-migration-verif.md` — ID `1f4pMcUl5u8W6wuqB8Tf1634U1wnmEsUL`.
13. `NOTE-CRYPT4-2026-12-07e-readyz-0003.md` — ID `1bQcET_-b35VLOkautO5yjfCkY9f69644`.

Réconciliation :
- Les notes 7–11 décembre confirment les travaux des PR #15–#19 et leurs limites (non fusionnées, pas de production, décisions Matt).
- Les notes Drive sur #17, #18 et #19 contiennent des SHA/runs antérieurs à la tête actuelle des PR. GitHub et Actions actuels priment : utiliser #17 head 2a342ab / run 48890991980, #18 head 9022bf9 / run 48901274532, #19 head ccc800e / run 48903342033.
- La note de rétention décrit le head cb9a361 et endpoint cron; elle doit être complétée par la tête exacte et le run 48727768000, ainsi que le constat que la base PR est ancienne.
- La note Drive canonique s'arrêtait à l'audit du 11 décembre; elle ne contenait pas l'état #17–#20 complet. Aucun miroir Drive du handoff OIDC du 14 décembre n'a été retrouvé.
- Les notes du 7 décembre concernant D1 sont historiques; le README actuel fixe PostgreSQL/Coolify comme seul chemin de production. Ne pas réintroduire D1 ni MongoDB.

## Tableau détaillé — fait / en cours / bloqué / reste

| Domaine | Fait / vérifié | En cours | Bloqué / reste |
|---|---|---|---|
| Dépôt & base | Repo, README, main SHA, commits, PR et issues relus | Synchronisation des journaux | Handoff principal périmé |
| PostgreSQL | Adaptateur, migrations et tests CI présents dans le code | Revue technique et intégration | PostgreSQL Coolify réel, migrations production, backups/restore non prouvés |
| Rétention Loi 25 | Code de purge, routes opérateur/cron, tests CI #15 verts | PR #15 ouverte | Décision `CRYPT4_RETENTION_DAYS`, secret de service `CRYPT4_OPS_TOKEN`, cron Coolify, base ancienne, approbation merge |
| OIDC | PKCE, issuer, state/nonce et durcissement endpoint origins dans le code; CI #20 verte | PR #20 brouillon | Enregistrement TAKATAK production, issuer/client/callback, origines autorisées et parcours réel |
| Administration client | Code org_admin, invitations, audit et tests #17 verts | PR #17 ouverte | Approbation merge et validation réelle avec compte client |
| Android/MDM | Profil géré, restrictions et CI Android #18 verte | PR #18 ouverte | Appareil réel, EMM réel, distribution signée, OIDC de production |
| Alertes/QR | Code, migrations 0005, tests et CI #19 verts | PR #19 empilée sur #17 | Merge #17 approuvé, rebase #19, tests client mobile |
| Concurrent | Threema Work documenté (#16) | Documentation | Actualiser après intégration; aucune revendication de parité |
| Public MIMT | Notes historiques identifient intégration dans dépôt séparé | Vérification à refaire | Statut live actuel non re-sondé dans cette passe; issue Coolify #128 notée antérieurement |
| SMTP | Politique SMTP seulement; aucun envoi dans cette passe | Préparation documentaire | Secrets/config de production et test SMTP autorisé |
| DNS/TLS/hosting | README fixe Coolify/PostgreSQL | Aucun déploiement | Domaine, DNS, TLS, service Coolify, SHA live, rollback non vérifiés |
| Confidentialité / intake | Politique, consentement et protections présentes dans le code | Rétention et opération | Intake public reste désactivé; aucune collecte réelle avant readiness et décision |
| Sécurité E2EE | Conception documentée | Architecture future | Implémentation complète, revue/audit indépendant, clés/appareil et clients de production |

## Blocages et décisions réservés à Matt / opérateur

1. Décider explicitement PR par PR avant toute fusion. Respecter dépendance #19 → #17.
2. Fixer la durée de conservation `CRYPT4_RETENTION_DAYS` en tenant compte de la suppression des demandes non traitées; ne pas inventer de valeur.
3. Fournir/configurer par console sécurisée les valeurs d'exploitation nécessaires (notamment `CRYPT4_OPS_TOKEN`, `DATABASE_URL`, OIDC et SMTP), sans les poster dans Chat/Drive/GitHub.
4. Rétablir l'accès administrateur Coolify et vérifier service, PostgreSQL, DNS/TLS, sauvegardes/restauration, cron et rollback.
5. Valider le client TAKATAK OIDC de production et les origines exactes autorisées.
6. Tester Android sur appareil réel et console EMM avant toute revendication de gestion d'appareils.
7. Refaire une sonde live du domaine et vérifier le SHA servi, /healthz, /readyz, authentification, isolation organisation et parcours opérateur avant de parler de production.

## Actions de cette passe

- Lecture seule : dépôt, README, handoff, commits récents, six PR, fichiers de notes sur les branches et liste des issues ouvertes.
- Drive : recherche, pagination et lecture individuelle des 13 notes CRYPT4.
- Aucune fusion, aucun déploiement, aucune modification de secrets, aucun achat, aucune communication externe, aucun courriel.
- État global : **NON FINALISÉ — aucune preuve LIVE de production nouvelle obtenue pendant cet audit.**

— Taktak


## Addendum — audit successeur indépendant, 2026-12-14 15:03 HNE

### Tête réelle et correction du présent journal
- Lecture directe de `refs/heads/main` : `00f5755fe818bd73295c4a0fcbaec3e2b0bce762`.
- Le commit `00f5755fe818bd73295c4a0fcbaec3e2b0bce762`, daté 2026-12-14 12:43:17 UTC, est le seul commit après `1b60e8a7a62fc24010097fcf2c7198d3818a6596`. Le compare GitHub confirme 1 commit ahead, 0 behind et un seul fichier modifié : ajout de cette note. Il ne contient aucun changement applicatif.
- La présente note avait donc une tête de départ dépassée dès son propre commit. Les références à `1b60e8a7` restent utiles comme ancienne base de PR, mais ne sont plus la tête actuelle de main.
- Arbre Git récursif actuel complet : `truncated=false`. Les dossiers/fichiers Android, docs, migrations, messaging, scripts, tests et Worker sont présents.

### Six PR — vérification directe et CI sur SHA exact
| PR | État / base / tête | CI relue directement | Conclusion |
|---|---|---|---|
| #15 | OPEN; base `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`; tête `cb9a361e5bba4833bd2321ffdec405ebb09d31ad` | run 48727768000, pull_request, completed/success sur cette tête | Rétention durable + endpoint de cron. Base ancienne; non fusionnée. |
| #16 | OPEN; base `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`; tête `d1bc7cbf4896b922ad813d67e3dd470f5637079e` | Aucun run retourné sur cette tête | Documentation seulement; ne pas appeler CI verte. Base ancienne. |
| #17 | OPEN; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; tête `2a342ab946f3f75939ec99cdb4520e7371346fd6` | run 48890991980, completed/success sur cette tête | Console org_admin, invitations et journal; pas de test réel OIDC/production. |
| #18 | OPEN; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; tête `9022bf9b9271d36051c93879991768872d120ee0` | run 48901274532, completed/success sur cette tête | Configuration Android gérée; pas de téléphone ni console EMM réelle. |
| #19 | OPEN; base = branche #17, tête #17 `2a342ab946f3f75939ec99cdb4520e7371346fd6`; tête #19 `ccc800e4158aef1b8ae3185d49ba356cb159a8b5` | run 48903342033, completed/success sur cette tête | Alertes + QR; dépend de #17, doit être retargetée/rebasée après décision sur #17. |
| #20 | OPEN, draft; base `1b60e8a7a62fc24010097fcf2c7198d3818a6596`; tête `6e3a33e67066b9d52c44c10ff985d21a5c00117e` | run 49272482495, completed/success sur cette tête | Durcissement des origines OIDC; correctif non présent sur main. |

- Recherche GitHub des issues ouvertes dans `takatakca/CRYPT4` : zéro résultat.
- Le statut `mergeable=true` ne constitue ni approbation ni preuve que la PR est validée sur la tête actuelle de main.
- Les cinq succès CI sont des vérifications de branches. Le README précise que les vérifications web ne se connectent pas au serveur MIMT et ne déclenchent aucun déploiement de production.

### Constats techniques indépendants
1. `package.json` impose Node `>=24`; dépendances déclarées : `jose` et `esbuild`.
2. README : PostgreSQL/Coolify seulement en production via `DATABASE_URL`; démarrage production refusé sans cette variable. SQLite est réservé au développement/tests; MongoDB non pris en charge.
3. Migrations PostgreSQL présentes sur main : 0000 intake, 0001 workspace, 0002 commerce/Loi 25, 0003 rate limit. `scripts/postgres.mjs` applique les migrations au démarrage sous `pg_advisory_xact_lock` et journalise dans `crypt4_schema_migrations`.
4. `test/migrations-consistency.test.js` compare les listes SQLite/PostgreSQL et le journal Drizzle, et vérifie l'existence des fichiers des deux dialectes.
5. `test/readyz.test.js` vérifie qu'une table migrée manquante fait retourner 503. Les notes historiques décrivent la sonde comme couvrant cinq tables; cela ne prouve pas qu'une base de production existe.
6. Limite d'abus documentée : cinq nouvelles demandes par adresse sur 600 secondes par défaut; stockage indisponible = refus 503; proxy Coolify documenté avec `CRYPT4_TRUSTED_PROXY_HOPS=1`.
7. Le code `worker/identity.js` actuellement sur main vérifie le protocole HTTPS des endpoints OIDC mais n'impose pas leur origine exacte égale à celle de l'émetteur.
8. PR #20 ajoute une liste blanche d'origines HTTPS exactes pour authorization_endpoint, token_endpoint et jwks_uri; rejette les entrées mal formées; applique no-store et les politiques de redirection. Ce correctif reste hors main jusqu'à une fusion autorisée.
9. Le code principal prévoit des sessions de huit heures et une tentative de connexion à durée limitée; les tests OIDC utilisent des fournisseurs synthétiques et ne certifient pas l'intégration TAKATAK de production.
10. Les migrations 0004 (administration) et 0005 (alertes) ne sont pas dans l'arbre main observé; elles sont portées par les PR #17 et #19 non fusionnées.
11. PR #15 ajoute la purge des tables durables `intake`, `contact_requests`, `privacy_requests`, ainsi qu'un endpoint de cron `/v1/ops/retention`. Cette fonctionnalité n'est pas sur main.
12. `CRYPT4_RETENTION_DAYS` est une décision propriétaire; absence/valeur invalide désactive la purge. Attention : la purge par âge peut supprimer des demandes non traitées.
13. `CRYPT4_OPS_TOKEN` est requis pour activer l'endpoint de cron; sa configuration et le cron Coolify ne sont pas vérifiés.
14. PR #17 décrit invitations à usage unique, 7 jours, empreinte SHA-256, maximum 50 invitations en attente, journal par organisation et garde du dernier administrateur. Non fusionnée.
15. PR #18 décrit six restrictions de configuration gérée Android et six tests JUnit; aucune validation sur téléphone/console EMM réelle.
16. PR #19 décrit alertes d'organisation (20 actives max, durée 1–720 heures, défaut 72 heures) et QR pour invitations; aucun envoi externe email/SMS/push. PR empilée sur #17.
17. Le manifeste Android main nomme l'application « CRYPT4 Lab »; l'écran de connexion demande un compte fictif de laboratoire et une connexion locale par USB. Ne pas présenter cette application comme client commercial de production.
18. `docs/E2EE-DESIGN.md` porte explicitement le statut CONCEPTION, non implémenté dans ce dépôt; audit cryptographique indépendant requis avant toute affirmation publique.
19. `docs/DEPLOY-MIGRATIONS.md` fixe PostgreSQL/Coolify comme chemin canonique et indique que D1 est abandonné.
20. La CI GitHub ne prouve ni service PostgreSQL Coolify, ni DNS/TLS, ni sauvegardes/restauration, ni rollback, ni SHA réellement servi.

### Réconciliation Drive, dates, prix et décisions
- La note Drive canonique « NOTE CRYPT4 — 2026-12-09 (c) » a été retrouvée; métadonnées Drive : mise à jour 2026-12-14 12:43:20 UTC. Les notes individuelles #15 retention, #17 console, #18 MDM, #19 alertes/QR, #16 concurrent et les notes de migrations/E2EE ont été relues dans cette passe.
- Les notes 11 décembre sont historiques et contiennent des SHA/runs antérieurs; les références GitHub/Actions du tableau ci-dessus sont prioritaires.
- Décision commerciale du 2026-12-07 consignée dans la note Drive : forfait 3 mois = 1 000 $/mois; forfait 6 mois = 5 000 $ au total; rabais nouveau client = AUCUN. Ces prix sont des décisions/documentation, pas une preuve de ventes ou paiements.
- SMTP : la note du 7 décembre dit que Gmail SMTP agence (smtp.gmail.com, port 587) a été décidé pour le déploiement; d'autres notes disent que secrets/config opérationnels Coolify restent à confirmer. Conclusion réconciliée : choix de transport documenté, mais configuration et livraison SMTP en production non certifiées. SMTP seulement; aucun courriel envoyé.
- Le handoff `docs/STATUS-HANDOFF.md` conserve un en-tête du 6 décembre et des sections historiques; ne pas l'utiliser seul comme état courant.
- L'intégration du site public MIMT est dans un dépôt séparé `takatakca/mimtcaapp`. Les notes historiques indiquent un pilote Android sur invitation; aucune sonde live actuelle du service CRYPT4 autonome ni preuve de SHA de production n'a été obtenue dans cette passe.
- Aucun montant de coût d'hébergement, de coût fournisseur, de chiffre d'affaires ou de paiement CRYPT4 n'a été prouvé par les sources lues.

### Tableau de décision et état final
| Sujet | État confirmé | Action/approbation restante |
|---|---|---|
| Main | `00f5755f`, commit documentaire seulement | Actualiser les références de tête dans les notes/handoff |
| #15/#16 | PR ouvertes; bases anciennes | Rebase/validation sur main et approbation explicite avant fusion |
| #17/#18/#20 | PR ouvertes; bases 1b60e8a7 | Revalidation contre main et décision Matt |
| #19 | PR empilée sur #17 | Décider #17 puis rebaser/retargeter #19 |
| OIDC | Défaut d'origine non corrigé sur main; correctif #20 CI verte mais non fusionné | Décision de fusion et validation issuer/client/callback en production |
| Rétention | Code #15 non fusionné; durée non fixée | Décision de durée et configuration sécurisée du jeton/cron |
| PostgreSQL | Code et migrations présents | Service réel Coolify, migration, backups/restore à prouver |
| SMTP | SMTP Gmail 587 décidé dans une note | Configuration opérationnelle à confirmer; aucun envoi |
| Android/MDM | Laboratoire | Téléphone, EMM, distribution et tests réels |
| E2EE | Conception seulement | Implémentation, revue/audit indépendant |
| Production | Aucune preuve nouvelle de service CRYPT4 autonome | Domaine, DNS/TLS, SHA servi, /healthz, /readyz, login, isolation, rollback |

### Restrictions et résultat de cette passe
- Aucun merge, rebase, déploiement, redémarrage, modification de secret, modification de rétention, achat, paiement, envoi externe ou courriel.
- Aucun accès Coolify ni aucune donnée client/base de production consultés.
- Statut : NON FINALISÉ. Les tests CI sont des preuves de code sur branches, non une certification LIVE.
- Prochaine étape sûre : comparer les six branches à `00f5755f`, décider PR par PR, traiter le correctif OIDC #20 avant d'autoriser un vrai parcours OIDC, puis obtenir l'accès administrateur Coolify pour la vérification production. Ne pas activer l'intake public avant la recette complète.

— Taktak
