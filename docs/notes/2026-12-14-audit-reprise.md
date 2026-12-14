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
