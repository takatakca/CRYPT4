# CRYPT4 — Analyse concurrentielle directe : Threema Work

**Date de vérification :** 2026-12-09
**Auteur :** Taktak
**Complète :** `docs/COMPETITOR-CRYPTCOM.md` (CryptCom, concurrent grand public « appareil durci »)

## Pourquoi Threema Work

CryptCom vise un téléphone durci vendu par revendeurs. Threema Work se place exactement sur le créneau de CRYPT4 tel que décrit sur `mimt.ca/securise/` : une messagerie privée **pour les équipes**, administrée par l'organisation, avec gestion des appareils. C'est le concurrent direct le plus proche du positionnement légitime retenu pour CRYPT4 (usages licites seulement, aucune fonction d'évasion).

Les éléments ci-dessous résument les déclarations publiques de l'éditeur et des fiches de logiciels. Ils ne valent pas audit indépendant.

## Ce que Threema Work affiche publiquement

| Domaine | Threema Work (déclaré) | État CRYPT4 vérifié dans le dépôt (main `8a9f34f`) |
|---|---|---|
| Positionnement | Messagerie d'affaires sécurisée, suisse, conforme au RGPD, pour employés, partenaires et clients | Portail web, intake, Loi 25, console opérateur ; messagerie = laboratoire Android/Matrix seulement |
| Administration | Console de gestion (« management cockpit ») pour les utilisateurs et licences | Autorisations par organisation (membre / org_admin / opérateur) via `scripts/access.mjs` ; pas de console d'administration client en libre-service |
| Gestion d'appareils | « Threema MDM » : préconfiguration de l'app et politiques ; intégration aux MDM/EMM existants, mais utilisable sans | Enrôlement Android/EMM prévu, non livré |
| Identité | Pas de numéro de téléphone ni de courriel requis ; intégrations listées : Ivanti Neurons for MDM, Microsoft Entra ID | OIDC TAKATAK avec PKCE (code présent) ; enregistrement de production non vérifié |
| Métadonnées | Groupes et listes de contacts gérés sur les appareils, pas sur le serveur | Conception E2EE documentée (`docs/E2EE-DESIGN.md`), non implémentée |
| Code | Application Threema Work open source | Dépôt privé ; pas de publication ni d'audit |
| Fonctions | Fichiers de tout type, photos, vidéos, localisation, messages vocaux, app de bureau | Pièces jointes chiffrées au labo seulement |
| Hébergement | Cloud de l'éditeur ou **OnPrem** (auto-hébergé, prix sur demande) | Auto-hébergé visé : PostgreSQL sur Coolify (non raccordé) |
| Reconnaissance | Cité dans The Forrester Wave™: Secure Communications Solutions, T3 2024 | Aucune |

## Prix publics (page officielle, 2026-12-09)

| Forfait | Prix / utilisateur / mois | Licences max. | Différence déclarée |
|---|---|---|---|
| Core | 3,00 $ US (paiement annuel) | 200 | Gestion centralisée des utilisateurs |
| Professional | 5,00 $ US (paiement annuel) | Illimitées | + automatisation, messages de diffusion, options d'administration |
| OnPrem | Sur demande | Illimitées | Auto-hébergement, contrôle complet |

Comparaison avec les prix CRYPT4 fixés par Matt le 2026-12-07 (`worker/commerce.js`) : 1 000 $/mois (forfait 3 mois) et 5 000 $ (forfait 6 mois). Ces montants ne sont pas comparables à un abonnement par siège. Ils ne se défendent que si CRYPT4 vend un **service géré** (appareil configuré, données mondiales, accompagnement, cyberservices) et non une simple licence de messagerie. Le site doit le dire clairement pour éviter une comparaison défavorable.

## Où CRYPT4 peut se différencier honnêtement

1. **Québec / Loi 25 et français d'abord** : politique FR/EN/ES, responsable nommé (Pierre Lévesque), demandes d'accès, de rectification et de suppression déjà codées, rétention configurable (PR #15). Threema met en avant le RGPD, pas la Loi 25.
2. **Service géré de bout en bout** : appareil, ligne, accompagnement et cyberservices regroupés, là où Threema vend une app et laisse le MDM au client.
3. **Transparence vérifiable** : centre de transparence sécurité bilingue (PR #11) qui sépare ce qui est livré de ce qui ne l'est pas.
4. **Hébergement canadien auto-géré** (Coolify / PostgreSQL), à documenter une fois en production, avec sauvegardes et restauration prouvées.

## Écarts à combler pour être crédible face à Threema Work

1. **Console d'administration client** (org_admin) : inviter et retirer des membres, voir les appareils et révoquer les sessions, sans passer par l'opérateur. C'est la base attendue dès le premier forfait de Threema.
2. **Profil MDM/EMM** : paramètres gérés Android (managed configurations) pour préconfigurer l'app et désactiver l'export ; compatibilité avec les EMM courants.
3. **Messagerie de production** : client Android avec clés persistantes dans Android Keystore, E2EE audité, puis app de bureau ou web.
4. **Minimisation des métadonnées** : annuaire et groupes réduits au strict nécessaire côté serveur, documentés dans la politique Loi 25.
5. **Diffusion / alertes** (équivalent « broadcast ») pour les clients d'affaires, avec journal d'audit.
6. **Preuve externe** : audit cryptographique indépendant avant toute affirmation publique de sécurité ; publication du modèle de menace.

Aucune de ces fonctions n'est revendiquée comme disponible ; ne pas les annoncer avant livraison et vérification.

## Hors cadre (rappel)

Comme pour CryptCom : pas d'usurpation d'identifiants (IMEI), pas de camouflage d'app, pas d'effacement destiné à détruire des preuves, pas de relais anti-surveillance. Threema Work n'en a pas besoin pour dominer son marché : la confiance et l'administration suffisent.

## Note : Element (Matrix)

Le laboratoire Android de CRYPT4 utilise Matrix. Element, l'éditeur fondé par les créateurs de Matrix, vend la même pile en entreprise, auto-hébergée ou isolée du réseau, avec une référence gouvernementale (Tchap, plus de 300 000 fonctionnaires français). Si CRYPT4 garde Matrix, Element est à la fois un concurrent et un fournisseur possible du serveur. Le choix « construire ou s'appuyer sur Element Server Suite » est une décision d'architecture à prendre avant le client de production.

## Sources consultées le 2026-12-09

- https://threema.com/en/work/preise (forfaits et prix)
- https://work.threema.ch/ et https://work.threema.ch/help (console, MDM, open source)
- https://threema.com/en/blog/threema-for-organizations-threema-work (intégration MDM/EMM, distribution ouverte)
- https://www.capterra.com/p/237431/Threema-Work/ et https://www.capterra.com.au/software/1019757/threema-work (sans numéro de téléphone ; intégrations Ivanti, Entra ID)
- https://sourceforge.net/software/product/Threema-Work (mention Forrester Wave T3 2024)
- https://element.io/pricing, https://element.io/hosting/on-premise (Element, Tchap)
