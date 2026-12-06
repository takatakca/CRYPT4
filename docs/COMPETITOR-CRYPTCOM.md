# CRYPT4 — Analyse concurrentielle directe : CryptCom

**Date de vérification :** 2026-12-06  
**Source primaire :** https://cryptcom.com/  
**Licence publique consultée :** https://cryptcom.com/end-user-license-agreement/  
**Auteur :** Taktak

## Résumé

La page publique MIMT `/securise/` et son équivalent anglais étaient encore affichés en mode « projet pilote » / « pilot project » au contrôle en direct du 2026-12-06. Ils demandent des exemples fictifs et décrivent la messagerie comme en développement. Ce contenu public contredit l'objectif de lancement LIVE demandé par Matt; toutefois, il serait trompeur de retirer l'étiquette pilote avant que le service de production, l'identité TAKATAK et le client Android soient réellement disponibles. La mise à jour de ce site dépend de son dépôt/pipeline distinct et de la clôture des bloqueurs CRYPT4.



CryptCom est le concurrent direct explicitement cité dans le blueprint CRYPT4. Son site commercial présente une offre intégrée : application de messagerie, fonctions de coffre-fort, appareils Android configurés, distribution partenaire et support. Les éléments ci-dessous décrivent les déclarations commerciales du site; ils ne constituent pas une validation indépendante de leur sécurité, de leur efficacité ou de leur disponibilité.

## Offre affichée par CryptCom

| Domaine | Offre déclarée par CryptCom | État CRYPT4 constaté dans le dépôt |
|---|---|---|
| Messagerie | Chat chiffré, groupes, accusés de livraison/lecture, édition/suppression et minuterie d'expiration | Laboratoire Matrix et contrôles d'espace; pas encore de client de production vérifié |
| Médias | Photos annotables, vidéo chiffrée, notes vocales | Pièces jointes chiffrées couvertes par le laboratoire; pas de livraison client de production démontrée |
| Notes et coffre | Mémos avec photos, voix, vidéo et listes; coffre chiffré | Pas encore implémenté en production |
| Appels | Appels vocaux chiffrés et messages vocaux; appels vidéo annoncés | Pas de service d'appel CRYPT4 en production |
| Traduction | Traduction de messages | Pas de fonction CRYPT4 vérifiée |
| Sécurité d'urgence | PIN de contrainte/SOS, masquage de texte, fonctions d'effacement | Pas implémenté; ne pas promettre ni ajouter d'effacement destructif sans modèle de menace, consentement et revue juridique |
| Activation | Activation par QR et offre SIM avec redondance opérateur | Pas de flux d'activation Android/EMM en production |
| Appareil | Partition cachée, cloaking d'application, IP/IMEI rotatifs, effacement sur saisie/activité, absence de mises à jour push revendiquée | CRYPT4 vise des contrôles Android documentés et des mises à jour signées; ne pas copier l'usurpation d'identifiants, le cloaking, les promesses anti-surveillance ou l'absence de correctifs |
| Partenaires | Portail tablette/téléphone pour revendeurs, gestion d'entreprise et support | Parcours partenaire prévu, pas encore vérifié en production |
| Soutien | Support depuis l'application et portail de tickets web | Pas de ticketing CRYPT4 livré dans le dépôt actuel |

## Ajout retenu dans cette passe

### Centre de transparence sécurité bilingue

Une fonction utile et sûre a été ajoutée au site CRYPT4 sur la branche `feature/security-transparency-center` :

- Page française : `/securise/securite/`
- Page anglaise : `/en/secure/security/`
- Lien depuis la navigation principale.
- Séparation explicite entre les fonctions présentes dans le code et les capacités qui ne sont pas encore déclarées disponibles.
- Déclaration claire que l'authentification OIDC dépend toujours de l'enregistrement TAKATAK de production.
- Déclaration claire que PostgreSQL est exigé en production mais que le service Coolify doit encore être raccordé et vérifié.
- Aucune certification, aucun audit indépendant et aucune capacité E2EE de production ne sont revendiqués.

Cette fonction répond au besoin de confiance et de transparence sans recopier des déclarations techniques non vérifiées du concurrent.

## Écarts prioritaires à combler ensuite

1. **Support/tickets opérateur** : boîte de réception sécurisée, attribution, statut, historique d'audit, SLA et notifications SMTP. À faire après approbation du flux de support et de la politique de conservation.
2. **Coffre local chiffré** : stockage app-private, clés protégées par Android Keystore, export contrôlé et récupération optionnelle après revue cryptographique indépendante.
3. **Notes vocales et pièces jointes** : chiffrement côté client avant téléversement, limites de taille, analyse de fichiers côté destinataire et absence de clair dans les logs/notifications.
4. **Traduction** : option côté appareil ou fournisseur explicitement choisi, opt-in par conversation et avertissement avant transmission à un service externe.
5. **Appels** : WebRTC avec protection média de bout en bout vérifiée, rekey des groupes et refus de rétrograder la sécurité.
6. **QR d'activation et gestion des appareils** : invitations à usage unique, expiration, vérification du tenant, état d'appareil et révocation auditée.
7. **Portail partenaire** : rôles délégués par organisation, inventaire, demandes d'activation, tickets et journal d'activité.

## Fonctionnalités CryptCom non retenues

Les affirmations de changement d'IMEI, camouflage d'application, partitions cachées, IP tournantes comme garantie anti-surveillance, effacement déclenché par secousse/inactivité et absence de mises à jour poussées ne sont pas reprises. Elles peuvent nuire à la conformité, à la récupération, à la sécurité des mises à jour ou à la transparence. Elles ne sont pas nécessaires pour dépasser un concurrent sur la confiance, la gestion des accès, la qualité d'exploitation et la protection vérifiable.

## Sources

- CryptCom, site officiel, pages produit et partenaires : https://cryptcom.com/
- CryptCom, End User License Agreement : https://cryptcom.com/end-user-license-agreement/
- Centre canadien pour la cybersécurité, Instant messaging (ITSAP.00.266) : https://www.cyber.gc.ca/en/guidance/instant-messaging-itsap00266
- Centre canadien pour la cybersécurité, Securing the enterprise for mobility (ITSM.80.001, 2026) : https://www.cyber.gc.ca/en/guidance/securing-enterprise-mobility-itsm80001
- NCSC, Secure communication principles : https://www.ncsc.gov.uk/guidance/secure-communication-principles

## Statut

L'analyse est documentaire et fondée sur les déclarations publiques du concurrent. Le centre de transparence est codé sur la branche nommée; sa CI et sa fusion restent à confirmer. Aucun déploiement de production n'est revendiqué.
