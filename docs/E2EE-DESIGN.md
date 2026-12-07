# CRYPT4 — Conception du chiffrement de bout en bout (E2EE)

**Statut : CONCEPTION. Pas encore implémenté dans ce dépôt.**
Signé : Taktak · 2026-12-07

Ce document décrit l'architecture E2EE **visée** pour la messagerie d'entreprise CRYPT4. Il ne décrit pas du code présent : le dépôt actuel est la vitrine bilingue + l'API (intake, OIDC TAKATAK, PostgreSQL). Le centre de transparence (`/securise/securite/`) doit continuer de marquer ces fonctions « pas encore disponibles » tant qu'elles ne sont pas livrées et vérifiées. Rien ici ne doit être présenté au public comme actif.

## Cadre et portée

CRYPT4 est un produit **légitime** de communications d'entreprise, à usage licite seulement (voir l'EULA). L'E2EE sert à protéger la confidentialité des communications d'affaires contre l'interception réseau et la compromission du serveur — pas à contourner un processus légal. Les fonctions hors cadre restent **exclues et non conçues** : changeur d'IMEI, effacement destiné à détruire des preuves, déguisement d'application, coupure des mises à jour de sécurité, relais/IP anti-surveillance, changeur de voix. Elles n'apparaissent pas dans cette conception, volontairement.

Les primitives décrites ici sont des standards publics et éprouvés (famille du protocole Signal). Ce document reste au niveau architecture; il ne fournit aucune recette d'évasion.

## Modèle de menace (dans le cadre licite)

- **Protégé contre** : écoute passive du réseau; compromission ou assignation du serveur relais (le serveur ne détient pas les clés privées ni le clair); vol d'un appareil au repos (clés protégées par le dépôt de clés de l'OS + NIP/biométrie).
- **Non visé** : un point de terminaison déjà compromis (logiciel malveillant sur l'appareil); l'analyse de trafic au niveau réseau; la coopération volontaire d'un participant. CRYPT4 ne prétend pas rendre un appareil « introuvable » ni défaire une enquête légale.

## Primitives cryptographiques

- Échange de clés initial : **X3DH** (Extended Triple Diffie-Hellman) sur courbe X25519.
- Session et secret de transmission : **Double Ratchet** (ratchet symétrique + ratchet Diffie-Hellman), nouvelle clé par message.
- Chiffrement de contenu : **AES-256-GCM** (ou XChaCha20-Poly1305), nonce unique par message, AAD liant l'entête.
- Signatures d'identité : **Ed25519**.
- Dérivation de clés : **HKDF-SHA-256**. Empreintes de vérification : SHA-256.
- Aucune clé privée ne quitte l'appareil. Génération et stockage via le dépôt de clés matériel de l'OS (Android Keystore / StrongBox lorsque disponible).

## Hiérarchie des clés

1. **Clé d'identité** (Ed25519/X25519) par utilisateur-appareil, longue durée.
2. **Clé signée de pré-échange** (signed prekey), rotation périodique, signée par l'identité.
3. **Clés à usage unique** (one-time prekeys), lot reconstitué sur le serveur, consommées à l'établissement de session.
4. **Clés de session** (chaînes d'envoi/réception du Double Ratchet), éphémères, par conversation et par appareil.

Le serveur ne détient que des clés **publiques** (bundle de pré-échange) pour permettre l'établissement asynchrone; jamais de clé privée, jamais de clair.

## Établissement et messagerie

- Session 1:1 : X3DH pour dériver le secret racine, puis Double Ratchet pour la suite.
- Groupes : clés d'expéditeur (sender keys) par membre, distribuées via les sessions 1:1 chiffrées; rotation à chaque changement d'appartenance. Un groupe « zéro connaissance » signifie que le serveur ne voit ni la liste des membres en clair ni le contenu — pas une promesse d'anonymat absolu que CRYPT4 ne pourrait pas tenir.
- Métadonnées : minimisées (Loi 25). Idéalement expéditeur scellé (sealed sender) pour réduire l'exposition de l'expéditeur au serveur. Ce qui doit transiter (routage, horodatage de remise) est documenté et conservé le minimum nécessaire.
- Accusés de livraison/lecture, modification/suppression de message et minuterie d'auto-destruction : signaux applicatifs **dans** le canal chiffré; la minuterie efface le message localement sur les appareils des participants. Ce n'est pas un mécanisme anti-preuve : c'est une rétention réduite côté utilisateur, cohérente avec la minimisation Loi 25.

## Multi-appareils, sauvegarde, comptes

- Multi-appareils : chaque appareil a sa propre identité; l'ajout d'un appareil passe par une vérification (code/scan) entre appareils de l'utilisateur.
- Sauvegarde chiffrée : fragments chiffrés côté client avec une clé dérivée d'une **phrase de passe personnelle** (Argon2id) de l'utilisateur; le serveur ne peut pas restaurer sans elle. Restauration = possession de la phrase de passe, pas une porte dérobée.
- Comptes/identité : rattachés à **TAK Auth** (OIDC TAKATAK) pour l'authentification du compte et l'isolation par organisation. L'identité TAK Auth autorise l'accès au compte; elle ne donne jamais accès aux clés privées de messagerie (qui restent sur l'appareil). Révoquer des sessions de l'espace (déjà implémenté) ne révoque pas les clés de messagerie — distinction déjà notée dans l'espace.

## Alignement Loi 25

- Minimisation : ne transitent et ne se conservent que les métadonnées strictement nécessaires au service; aucun contenu en clair côté serveur.
- Droits : les demandes d'accès/rectification/suppression (déjà implémentées pour les données de la vitrine) devront couvrir, à la livraison de la messagerie, les métadonnées de compte détenues côté serveur — le contenu chiffré n'étant pas lisible par l'exploitant.
- Responsable : Pierre Lévesque (confidentialite@mimt.ca).

## Hors périmètre de ce dépôt

L'implémentation réelle (client de messagerie, OS durci, intégration du dépôt de clés, relais) ne se code pas dans ce dépôt web/API et relève d'un autre chantier + du déploiement TAKATAK. Ce document sert de référence de conception et de base au contenu « prévu » du centre de transparence. À la livraison : audit cryptographique indépendant avant toute affirmation publique de capacité.
