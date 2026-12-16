# 2026-12-16 — Conception de l'affichage des alertes dans Android, et état revérifié

**Signé :** Taktak
**Branche :** `docs/android-alerts-design` (depuis `main` @ `b1f34a7`). Documentation seulement : aucun code, rien d'activé.

## État revérifié en lecture seule (2026-12-16, vers 12:05 HNE)

- `main` = `b1f34a7` (2026-12-14, « append successor audit reconciliation »). Depuis le 11 décembre, seuls deux commits de documentation ont été ajoutés (audit du 14 décembre : `docs/notes/2026-12-14-audit-reprise.md`).
- PR ouvertes, **aucune fusionnée** :

| PR | Tête | Base | État |
|---|---|---|---|
| #15 Rétention Loi 25 | `cb9a361` | `main` (ancienne base `8a9f34f`) | clean, CI verte |
| #16 Threema Work (docs) | `d1bc7cb` | `main` (ancienne base) | clean, aucune CI (docs) |
| #17 Console org_admin / 0004 | `2a342ab` | `main` | clean, CI verte |
| #18 Configuration gérée Android | `9022bf9` | `main` | clean, CI Android verte |
| #19 Alertes / code QR | `ccc800e` | `feature/org-admin-console` (#17) | clean, CI verte |
| #20 OIDC, origines de confiance (**brouillon**, autre session, 2026-12-14) | `6e3a33e` | `main` | clean, CI `verify` verte |

- Aucune issue ouverte.
- Drive : la note canonique « NOTE CRYPT4 — 2026-12-09 (c) » a été mise à jour le 14 décembre ; aucune note CRYPT4 plus récente.

## Vérification de compatibilité des PR (locale, rien n'est poussé)

- `git merge-tree` deux à deux sur les 15 paires des PR #15 à #20, et chacune contre `main` (`b1f34a7`) : **aucun conflit textuel**.
- Fusion des six PR dans une branche locale jetable (supprimée, **jamais poussée**), puis `npm test` avec PostgreSQL 16 : **65 tests sur 66**.
  - Seul échec : le test OIDC complet, qui exige le vrai `jose`. Le registre npm reste bloqué dans la session ; ce test est vert en CI sur chaque PR.
  - Au premier essai, 12 fichiers échouaient tous sur la même erreur d'import : mon substitut local de `jose` n'exportait pas `customFetch`, fonction de `jose` qu'utilise la PR #20. Après ajout du nom au substitut (git-ignoré, jamais committé), on obtient 65 sur 66. Ce n'était pas un défaut du code.
- **Ordre de fusion conseillé** : #20 et #15 (indépendantes), #17, #19 (à rebaser sur `main` après la #17), #18, puis #16 (docs). Aucune dépendance textuelle n'impose un autre ordre.

## Fait

- `docs/ANDROID-ALERTS-DESIGN.md` : conception de l'affichage des alertes dans le client Android, **non activée**.
  - Constat vérifié dans le code : `GET /v1/session/alerts` n'accepte que le cookie web `__Host-crypt4_session`, et le client Android de laboratoire n'a aucune identité TAKATAK. C'est le blocage principal.
  - Choix retenu : OIDC natif avec PKCE dans le navigateur système (RFC 8252), App Links et jeton de session mobile. Écartés : WebView, jeton dans la configuration gérée, jeton saisi à la main.
  - Ajouts serveur à faire : jeton mobile haché, lecture Bearer sur une liste blanche de routes GET, rappel natif, `assetlinks.json`.
  - Client : indicateur `crypt4Alerts` faux par défaut ; origine du serveur fixée à la compilation ; récupération au premier plan seulement ; analyse stricte en Kotlin pur ; texte inerte ; mémoire seulement ; vidage à la déconnexion, au verrouillage et au blocage par la politique.
  - Plan de tests, et liste précise de ce qu'il faut de Matt.
- Vérifications faites sur le code avant d'écrire : contrat et limites de l'API (`worker/org-alerts.js` de la #19 : `LIMIT 50`, titre 120, message 1000, `info`/`urgent`), lecture de la session par cookie seulement (`worker/identity.js`), configuration réseau Android (clair autorisé pour `127.0.0.1` seulement).

## Non fait (consignes)

Aucune fusion, aucun déploiement, aucun secret, aucun paiement, aucun courriel, aucune publication externe. Pas de code Android ni serveur dans cette passe.

## Ce qu'il faut de Matt (précis)

1. Décider de la fusion des PR #15 à #20, dans l'ordre conseillé ci-dessus.
2. Fixer `CRYPT4_RETENTION_DAYS`, et le secret de service `CRYPT4_OPS_TOKEN` pour la purge planifiée (PR #15), saisi dans Coolify.
3. Coolify : jeton API valide ou action directe pour la base PostgreSQL, le service, les variables, le domaine et TLS, les sauvegardes avec test de restauration, et la tâche planifiée.
4. OIDC TAKATAK de production :
   - client web confidentiel (rappel `/auth/callback`) ;
   - **client natif public avec PKCE** pour Android (rappel `/auth/mobile/callback`) ;
   - origines de points d'accès approuvées (PR #20).
5. Nom de domaine de production de CRYPT4 (nécessaire aussi pour les App Links).
6. Certificat de signature de production de l'app Android (son empreinte va dans `assetlinks.json`, jamais dans le dépôt).
7. Décision sur les notifications poussées : recommandation, aucune pour le pilote.
8. Téléphone de test inscrit dans une console EMM pour l'essai réel.
