# CRYPT4 — audit de reprise du 10 décembre 2026 (Chat ordinaire)

## Périmètre et source de vérité
Audit réalisé via les connecteurs GitHub, Google Drive et Gmail. Dépôt confirmé : https://github.com/takatakca/CRYPT4 ; branche par défaut `main`, dépôt public, accès GitHub push/admin. Dossier Drive opérationnel : `00 — Opérations TAKATAK` (ID `11B5CeNU_lZgO2VFA_fzejoLJNkSZdnv-`). Document canonique Drive mis à jour : « NOTE CRYPT4 — 2026-12-09 (c) — Audit du site public et état Loi 25 ».

## GitHub — état vérifié à 19:46 HNE
- Référence exacte `refs/heads/main` = `35217dc4ac39adf879a9cc33fc0d04f9c3be9330`. Le commit est documentaire : mise à jour de `docs/STATUS-HANDOFF.md` pour suivre la correction publique MIMT PR #154; aucun changement fonctionnel CRYPT4 dans son diff.
- PR #15 « Law 25 retention/destruction for durable request tables » : ouverte, non fusionnée, tête `3a12c9d69f57132c5e4caaf3634e7778311e4581`, base déclarée `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`, 7 fichiers (+208/-0), mergeable=true. Workflow pull_request run 48252254240 « CRYPT4 web checks » = completed/success. Les notes antérieures indiquent 41 tests réussis; logs détaillés non relus dans cette reprise. La durée `CRYPT4_RETENTION_DAYS` reste une décision Matt; sans valeur valide, purge désactivée. Une purge par âge efface aussi les demandes non traitées : ne pas définir cette valeur sans approbation.
- PR #16 « docs: Threema Work competitor analysis, verified state and exact blockers » : ouverte, non fusionnée, tête `d1bc7cbf4896b922ad813d67e3dd470f5637079e`, base déclarée `8a9f34fb9b226f0f2976875a33e955e1d4008ba1`, 3 fichiers (+131/-3), documentation seulement, mergeable=true. Aucun workflow pull_request trouvé pour cette tête; elle ne doit pas être présentée comme CI verte.
- Les deux PR sont basées sur une ancienne tête de main (8a9f34f), alors que main est désormais 35217dc. Mergeable=true n'est pas une preuve de validation contre la tête actuelle. Aucun rebase, merge, push applicatif ou changement de production effectué.
- Le fichier `README.md` confirme PostgreSQL/Coolify uniquement en production, SQLite tests/dev seulement, intake désactivé par défaut, Android/communications présentés comme prévus/pilote. Le `docs/STATUS-HANDOFF.md` lu sur main affiche encore un en-tête périmé du 6 décembre; le commit 35217dc y ajoute un addendum du 9 décembre. Maintenir cette incohérence de date comme dette documentaire, ne pas réécrire le statut fonctionnel sans nouvelle preuve.

## Google Drive — notes et doublons
- Notes canoniques existantes retrouvées dans le dossier parent ci-dessus : NOTE 2026-12-07 Loi 25/commerce (ID 130BfUueIRpGoDvbzsGj79CYXZvr9AbOW); NOTE 2026-12-08 fusion PR14 (ID 1mitHHIt1tOb3g5kE2AgWiUEUvUrRHgWo); NOTE 2026-12-09 rétention (ID 1C9xIYbwmlRn_f_7ggYQXQUPSWVxtWIIf); NOTE 2026-12-09b état/blocages/concurrent (ID 1L-RqYuxENSvGmwsdfTV6ND-EoS9KkO-T); note d'audit consolidée (ID 1EdNUZqx_Q7ZMo4bmj2Q_tHvxmuAWy_hHQKYFMLBPXFY).
- Aucune nouvelle note de projet dupliquée : présent addendum ajouté au document d'audit consolidé.
- Le document Drive du 9 décembre relève les lacunes : CRYPT4 n'a pas de service de production dédié prouvé, PostgreSQL Coolify, DNS/TLS, sauvegardes/restauration, OIDC TAKATAK production et SMTP opérationnel non vérifiés; le client Android/Matrix demeure un laboratoire, E2EE et appels non livrés en production. La page publique MIMT décrit toujours le pilote; correction partielle Loi 25 en PR #154 de mimtcaapp, non fusionnée à la dernière preuve consignée.

## LIVE / concurrence
- Tentative d'ouverture web de https://crypt4.muse.ai, https://mimt.ca/securise/ et https://mimt.ca/en/secure/ : outil web a retourné Internal Error pour les trois URL. Le navigateur Opera connecté est indisponible (« Browser not connected; Allow AI connection »). Donc aucune réponse HTTP, capture, SHA servi ou parcours E2E n'a pu être certifié dans cette reprise. Ne pas marquer le site LIVE 200.
- Concurrent direct documenté : Threema Work, messagerie d'équipe administrée. Vérification web des pages officielles le 10 décembre : apps mobiles + desktop/web, appels voix/vidéo, partage de fichiers, sondages, groupes/diffusion, politiques hors-heures, cockpit d'administration, gestion utilisateurs et déploiement MDM/EMM. Prix officiels affichés : Core 3 et Professional 5 par utilisateur/mois, paiement annuel; OnPrem sur demande. Sources : https://threema.com/en/products/work ; https://threema.com/en/support/work ; https://threema.com/en/pricing. Cela confirme que les écarts CRYPT4 (client de production, E2EE audité, console client, MDM, diffusion, audit indépendant) sont substantiels; ne pas revendiquer de parité.

## Gmail / autorisation / communications
- Recherche Gmail récente CRYPT4 : aucun message d'approbation de Matt trouvé dans les résultats retournés. L'approbation PR par PR et la durée de rétention restent en attente selon les consignes du propriétaire et les notes projet.
- Aucune approbation de fusion observée. Ne pas fusionner PR #15/#16.
- Aucune dépense, aucun achat, aucun paiement, aucun déploiement, aucune modification de secrets ni appel réel.
- Politique des notes CRYPT4 existantes : courriel « TERMINÉ — CRYPT4 » SMTP uniquement; SMTP de production non confirmé. Aucun courriel envoyé via Gmail API et aucun brouillon Gmail créé.

## Décisions / blocages restants
1. Matt doit donner ou confirmer explicitement la durée `CRYPT4_RETENTION_DAYS` en connaissance du fait que les demandes non traitées sont également supprimées par âge.
2. Matt doit approuver PR #15 et #16 individuellement avant toute fusion; ensuite revalider les branches contre main 35217dc.
3. Accès admin Coolify requis pour vérifier/créer (sur ordre explicite) service PostgreSQL, variables, domaine, TLS, sauvegardes/restauration et planification de purge.
4. OIDC TAKATAK de production et parcours authentifié réel à vérifier avec identifiants fournis hors chat; SMTP de production à confirmer.
5. Vérifier le domaine CRYPT4 exact et le SHA réellement servi, puis recette desktop/mobile et consentement Loi 25; PR #154 de mimtcaapp et ses suites restent séparées du dépôt CRYPT4.
6. Conserver le libellé pilote tant que l'app, les communications et l'exploitation ne sont pas réellement livrées.

## Conclusion
CRYPT4 reste NON FINALISÉ. Cette reprise apporte une réconciliation documentaire et concurrentielle, mais aucune correction applicative ni preuve LIVE nouvelle. Aucun email « TERMINÉ » ne peut être justifié.


## Reprise Chat — 2026-12-11 01:50 HNE — vérifications de reprise (lecture seule)

- Source Drive canonique relue : « NOTE CRYPT4 — 2026-12-09 (c) — Audit du site public et état Loi 25 », document ID 1EdNUZqx_Q7ZMo4bmj2Q_tHvxmuAWy_hHQKYFMLBPXFY, révision AIABs59v_XP6wHnIYHRk-HO-CqBcxZpknV8tDcYGO_oGGu56dydfriaC_BdIBM3IuCFDr_xIeh6h4wmNpj53mwtZgYVeVh0kMDxYwat4_iA. Aucun nouveau document Drive créé.
- Dernier commit CRYPT4 observé : 5d3fe5d789a356212070dfd4293b9a2b793986b3 (« docs(crypt4): record Dec 10 audit and blockers », 2026-12-11 00:49:11 UTC). Diff limité à l'ajout du journal d'audit; aucun changement applicatif. Le contrôle combiné de statut pour ce SHA retourne une liste vide et aucun workflow push n'est retourné. Le SHA de main à la dernière preuve inscrite est 5d3fe5d789a356212070dfd4293b9a2b793986b3; aucune nouvelle preuve d'un autre SHA de main n'a été obtenue dans cette passe.
- PR #15 est toujours OPEN selon la lecture GitHub du 2026-12-11 01:50 HNE; son issue a été mise à jour le 2026-12-11 06:22:15 UTC (01:22:15 HNE). La tête connue dans les notes demeure 3a12c9d69f57132c5e4caaf3634e7778311e4581 et la CI pull_request run 48252254240 reste completed/success. Le commentaire de PR consigne 41 tests / 0 échec. La recherche de branche confirme que feature/loi25-retention existe, mais cette recherche ne retourne pas le SHA de tête; le SHA n'a donc pas été certifié de nouveau. PR #15 non fusionnée.
- PR #16 est toujours OPEN selon la recherche GitHub du 2026-12-11 01:50 HNE. La tête connue dans les notes demeure d1bc7cbf4896b922ad813d67e3dd470f5637079e; aucun workflow pull_request n'a été retourné pour ce SHA. La recherche confirme que docs/competitor-threema-blockers existe, sans exposer son SHA courant. PR #16 non fusionnée.
- Les PR #15 et #16 ont toujours, selon le dernier détail fiable consigné, la base ancienne 8a9f34fb9b226f0f2976875a33e955e1d4008ba1, antérieure à main 5d3fe5d. Aucun rebase, merge, push applicatif ou changement de production effectué. Mergeability n'est pas une validation CI contre la tête actuelle.
- Accès Coolify / réseau d'administration : échec d'accès au navigateur Opera connecté (« Browser not connected »; autorisation « Allow AI connection » requise). Aucun accès admin Coolify disponible; impossible de rétablir la session depuis ce connecteur. Aucune configuration modifiée.
- Test web public de https://crypt4.muse.ai : la navigation web retourne « URL is not accessible via this tool ». Ce n'est pas une preuve de panne DNS/TLS ni une réponse HTTP; aucun statut 200, certificat TLS, SHA servi ou parcours authentifié n'a été obtenu. Pas de sonde HTTP brute disponible dans cette session.
- PostgreSQL production/Coolify, migrations réellement appliquées, OIDC TAKATAK production, SMTP sortant, DNS/TLS du domaine CRYPT4, sauvegarde et restauration restent NON VÉRIFIÉS faute d'accès aux consoles, aux services et aux identifiants de production. Ne pas prétendre qu'ils sont rétablis.
- Rétention : CRYPT4_RETENTION_DAYS reste une décision Matt; la purge par âge supprime également les demandes non traitées. Intake public reste désactivé. SMTP uniquement selon la politique projet; aucun email envoyé.
- Prochaine étape exécutable après rétablissement par Matt : reconnecter Opera (« Allow AI connection »), ouvrir la console Coolify authentifiée et fournir les accès autorisés nécessaires; puis inventorier l'application, la base PostgreSQL, les variables sans divulguer les secrets, OIDC, SMTP, domaines/certificats, sauvegardes/restauration. Relever les SHA exacts des refs main et des deux branches PR avant toute comparaison. Ensuite seulement, avec approbations explicites, effectuer la recette de production et documenter les réponses HTTP, SHA servi et parcours authentifiés.
- Conclusion : NON FINALISÉ. Aucun point LIVE supplémentaire certifié; aucun merge, déploiement, changement de production, rotation de secrets, achat, paiement ou email.

