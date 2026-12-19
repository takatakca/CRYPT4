# CRYPT4 — Conception : affichage des alertes d'organisation dans le client Android

**Statut :** CONCEPTION SEULEMENT. Rien n'est activé ni codé dans l'application Android. Aucune requête réseau nouvelle.
**Date :** 2026-12-16
**Auteur :** Taktak
**Dépend de :** PR #19 (alertes, API `GET /v1/session/alerts`), PR #18 (configuration gérée Android), PR #20 (durcissement OIDC), toutes **non fusionnées** au moment de la rédaction.

## 1. Objectif

Afficher dans le client Android de CRYPT4 les alertes qu'un administrateur d'organisation publie (PR #19), avec les mêmes règles que le web :

- seuls les membres actifs d'une organisation active voient ses alertes ;
- les alertes urgentes passent d'abord ;
- une alerte expirée ou retirée disparaît.

Hors du périmètre de cette conception : les notifications poussées (Firebase Cloud Messaging ou autre service tiers), les SMS, les courriels et tout envoi externe. Les ajouter exigerait une décision distincte de Matt.

## 2. Ce qui existe aujourd'hui (vérifié dans le code le 2026-12-16)

| Élément | État |
|---|---|
| API serveur `GET /v1/session/alerts` | Dans la PR #19. Renvoie `{ "alerts": [ { id, organization_id, organization, severity, title, body, created_at, expires_at } ] }` : au plus 50 alertes, urgentes d'abord, temps en millisecondes epoch. |
| Authentification de cette API | **Cookie web seulement** : `getSession()` (`worker/identity.js`) lit le cookie `__Host-crypt4_session`, qui est posé à la fin du parcours OIDC TAKATAK du **navigateur**. Aucun jeton porteur (`Authorization: Bearer`) n'est accepté. |
| Client Android de laboratoire | Session Matrix sur un serveur local (`127.0.0.1:8988` par USB). **Aucune identité TAKATAK**, aucun appel à l'API web de CRYPT4. |
| Configuration gérée (PR #18) | `organization_id`, `organization_name`, verrouillage d'écran exigé, version minimale, déconnexion après inactivité, contact de soutien. La politique ne peut que restreindre. |
| Origine OIDC (PR #20) | Les points d'accès d'autorisation, de jeton et JWKS sont limités à l'origine de l'émetteur, ou à une liste explicite approuvée par Matt. |

**Conclusion :** l'affichage mobile ne peut pas fonctionner sans une identité TAKATAK côté téléphone. C'est le blocage principal, et il dépend de Matt (§ 9).

## 3. Choix d'authentification

| Option | Décision | Raison |
|---|---|---|
| **A. OIDC natif avec PKCE dans le navigateur système** (Custom Tabs ; RFC 8252, « OAuth 2.0 for Native Apps »), redirection par lien d'application HTTPS vérifié (App Links), puis jeton de session mobile émis par CRYPT4 | **Retenue** | Pratique recommandée pour les applications natives. Le mot de passe n'est jamais saisi dans l'app. Réutilise l'émetteur TAKATAK et la validation `state`/`nonce` déjà testés. Compatible avec la limitation d'origines de la PR #20. |
| B. WebView intégrée qui réutilise le cookie web | Rejetée | La RFC 8252 interdit les navigateurs intégrés pour l'authentification. L'app pourrait lire les identifiants, et la protection du cookie `__Host-` serait contournée. |
| C. Jeton poussé par la configuration gérée (EMM) | Rejetée pour l'identité | Une configuration gérée n'est pas un coffre à secrets : d'autres administrateurs EMM et les sauvegardes peuvent la lire. `organization_id` sert seulement d'indice de filtrage (§ 6). |
| D. Jeton saisi ou collé à la main | Rejetée | Exposé aux fuites (presse-papiers, captures) et sans révocation propre. |

## 4. Ajouts serveur nécessaires (à faire dans une PR future, non commencée)

1. **Jeton de session mobile** : même modèle que `workspace_sessions` (seule une empreinte SHA-256 est stockée), avec une colonne `kind` (`web` ou `mobile`) ou une table séparée. Durée courte (8 h, par exemple), renouvellement par un nouveau parcours OIDC, et révocation par la fonction existante « fermer les autres sessions ».
2. **Lecture `Authorization: Bearer` limitée à une liste blanche de routes** : d'abord `GET /v1/session/alerts`, puis `GET /v1/session/context`. **Jamais** pour les routes qui modifient l'état (POST), qui restent protégées par le cookie et le contrôle de même origine.
3. **Redirection native** : un rappel `https://<origine CRYPT4>/auth/mobile/callback`, déclaré dans le client TAKATAK, plus le fichier `/.well-known/assetlinks.json` qui lie l'app (empreinte du certificat de signature de production) au domaine.
4. **Contrat de réponse figé par un test** : les champs du § 2, les longueurs maximales (titre 120, message 1000, 50 alertes), `severity` limité à `info` ou `urgent`.

## 5. Conception du client Android (à faire, non activée)

- **Activation** : un indicateur de compilation `crypt4Alerts` (faux par défaut), plus la présence d'une session mobile valide. Sans les deux, le code n'appelle **aucun** réseau.
- **Origine du serveur** : fixée à la compilation (`BuildConfig`). Elle n'est **jamais** lue depuis la configuration gérée, pour qu'un administrateur EMM ne puisse pas rediriger le jeton vers un autre serveur. HTTPS obligatoire, aucune exception de trafic en clair (le `network_security_config` actuel n'autorise le clair que pour `127.0.0.1`, au labo).
- **Récupération** :
  - au premier plan seulement : à l'ouverture, puis toutes les 120 s tant que l'écran est visible ;
  - arrêt en arrière-plan, sans tâche de fond ni service ;
  - délai de 10 s par requête et attente progressive après une erreur ;
  - une réponse 401 efface le jeton et ramène à l'écran de connexion.
- **Analyse stricte** (Kotlin pur, testable sur la JVM comme `ManagedPolicy`) :
  - une alerte au champ manquant ou de mauvais type est ignorée, sans faire échouer la liste ;
  - titre de 120 caractères au plus, message de 1000 au plus, 50 éléments au plus, `severity` inconnu ignoré ;
  - tri recalculé côté client : urgentes d'abord, puis les plus récentes ;
  - une alerte déjà expirée selon l'heure du serveur n'est pas affichée.
- **Affichage** :
  - bandeau en haut de l'écran principal : couleur distincte et mention texte « Urgent » (l'information ne passe jamais par la seule couleur, pour l'accessibilité) ;
  - texte simple (`TextView`), **sans HTML ni liens automatiques** : le contenu vient d'un administrateur et doit rester inerte ;
  - nom de l'organisation et heure d'expiration affichés ;
  - FR et EN par ressources ; `FLAG_SECURE` reste actif.
- **Stockage** : en mémoire seulement. Rien sur disque ni en cache persistant. Tout est vidé à la déconnexion, au verrouillage pour inactivité (PR #18) et quand la politique bloque l'accès.

## 6. Interaction avec la configuration gérée (PR #18)

- Si `organization_id` est défini, le client n'affiche que les alertes de cette organisation. C'est un filtre d'affichage, pas une autorisation : le serveur reste la seule autorité.
- Si l'utilisateur n'est membre d'aucune organisation correspondante, le client affiche « Aucune alerte pour l'organisation qui gère cet appareil » et rien d'autre.
- Un blocage par la politique (mise à jour exigée, verrouillage d'écran absent) masque les alertes et vide la mémoire, comme pour la session Matrix.

## 7. Sécurité et vie privée (Loi 25)

- Aucun nouveau renseignement personnel n'est collecté : le client lit ce que le serveur a déjà, pour l'utilisateur déjà autorisé.
- Le jeton mobile n'apparaît jamais dans les journaux. Il est stocké avec l'Android Keystore (`EncryptedSharedPreferences` ou équivalent), effacé à la déconnexion et révocable depuis le web.
- Aucun service tiers (analytique, notifications poussées) n'est ajouté.
- Les fonctions d'évasion restent hors cadre, comme dans le reste de CRYPT4.

## 8. Plan de tests

| Niveau | Contenu |
|---|---|
| JVM (CI Android lab) | Analyse : champs manquants, types faux, longueurs, `severity` inconnu, tri, expiration, filtre `organization_id`, effacement à la déconnexion et au blocage. |
| Serveur (CI web) | Jeton porteur accepté sur la liste blanche seulement ; refus sur les POST ; jeton révoqué ou expiré refusé (401) ; contrat de réponse figé. |
| Appareil (manuel) | Téléphone de test inscrit dans une console EMM, compte TAKATAK de test : publication web, visible sur mobile en moins de 2 min ; retrait ; expiration ; blocage par politique. **Impossible sans les accès du § 9.** |

## 9. Ce qu'il faut de Matt avant de coder ou d'activer

1. **Fusionner (ou non) les PR #17 et #19** (alertes et rôle administrateur) et la **PR #20** (origines OIDC). Le design en dépend.
2. **Inscription d'un client natif TAKATAK OIDC de production** : client public avec PKCE, sans secret ; redirection `https://<origine CRYPT4>/auth/mobile/callback` ; origines autorisées conformes à la PR #20.
3. **Nom de domaine de production de CRYPT4**, nécessaire pour les App Links (`assetlinks.json`).
4. **Certificat de signature de production de l'app Android**, dont l'empreinte SHA-256 entre dans `assetlinks.json`. Il ne doit jamais être stocké dans le dépôt.
5. **Décision sur les notifications poussées** : rester en récupération au premier plan (recommandé pour le pilote, aucun service tiers), ou adopter un service de notifications, qui serait un envoi externe à approuver.
6. **Téléphone de test et console EMM** pour l'essai réel.

## 10. Étapes une fois débloqué (ordre proposé)

1. PR serveur : jeton de session mobile, lecture Bearer sur liste blanche, rappel natif, tests.
2. PR Android : analyseur et état en Kotlin pur avec tests JVM ; client réseau derrière l'indicateur `crypt4Alerts=false`.
3. PR Android : connexion par Custom Tabs, App Links et Keystore, toujours derrière l'indicateur.
4. Essai sur appareil réel, puis activation **seulement avec l'accord explicite de Matt**.
