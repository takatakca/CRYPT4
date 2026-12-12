# 2026-12-11 — Alertes d'organisation (0005) et invitation par code QR

**Signé :** Taktak
**Branche :** `feature/org-alerts`, **empilée sur `feature/org-admin-console` (PR #17)** : la PR a pour base la #17, donc son diff ne montre que ce travail. Elle dépend du rôle `org_admin`, du journal `org_audit` et de la migration 0004 de la #17. Si la #17 est fusionnée, rebaser sur `main`.

## Relecture avant d'agir (2026-12-11, vers 19:05 HNE)

- `main` = `1b60e8a`, inchangé.
- PR ouvertes : #15 `cb9a361`, #16 `d1bc7cb`, #17 `2a342ab`, #18 `9022bf9`. Aucune n'est fusionnée.
- Drive : dernière note `NOTE-CRYPT4-2026-12-11b-android-config-geree.md`, qui nommait cette étape comme la suivante. Consignes inchangées : aucun courriel, aucune fusion, pas de Coolify, d'OIDC, de secret ni de domaine.

## Fait

### Alertes d'organisation
- `worker/org-alerts.js` : un `org_admin` publie une alerte (`info` ou `urgent`) ou la retire.
  - Validation stricte : titre de 120 caractères au plus, sans caractère de contrôle ; message de 1000 au plus, retours à la ligne permis ; durée de 1 à 720 h (72 par défaut) ; 20 alertes actives au maximum.
  - Les membres actifs les voient dans l'espace (urgentes d'abord, texte échappé) et par `GET /v1/session/alerts` (JSON).
  - Rien n'est visible pour une organisation suspendue, un non-membre ou les membres d'une autre organisation.
  - Publication et retrait sont inscrits dans `org_audit`.
  - **Aucun envoi externe.**
- Migration **0005_org_alerts** (SQLite/D1 avec journal drizzle, et PostgreSQL) : table `org_alerts`, plus l'élargissement du `CHECK` des actions de `org_audit`. Sous SQLite, reconstruction de la table avec copie des lignes ; sous PostgreSQL, remplacement de `org_audit_action_check`. `/readyz` vérifie maintenant 8 tables.

### Invitation par code QR
- `worker/qr.js` : encodeur QR **sans dépendance** (le registre npm est bloqué dans la session). Norme ISO/IEC 18004, mode octet, niveau M, versions 1 à 10 (213 octets), masque choisi par pénalités.
- La page qui affiche une nouvelle invitation montre aussi le code QR du lien (SVG intégré, compatible avec la CSP `default-src 'none'`). Même usage unique, même expiration.
- `scripts/verify-qr.py` : vérification hors CI avec un décodeur indépendant (OpenCV).

## Vérifié localement (PostgreSQL 16.15, Node 22, OpenCV 5.0.0)

- `npm test` local : **49 tests sur 50**. Le seul échec est le test OIDC : `jose` est introuvable, faute d'accès au registre npm ; la CI le couvre. Le test PostgreSQL des alertes passe 10 fois sur 10.
- Mises à niveau sans perte de données : une base v5 (avec des lignes `org_audit`) passe en v6, sur PostgreSQL et sur SQLite. Les nouvelles actions sont acceptées et une action inconnue reste refusée.
- Code QR :
  - balayage de 181 matrices (versions 1 à 10, 8 masques forcés plus le masque automatique, texte UTF-8) : **181 sur 181 décodées au texte exact** par au moins un détecteur ou une échelle OpenCV, **jamais de texte erroné**. Avec le seul détecteur standard à l'échelle 8, 8 codes n'avaient pas été détectés ; ils se décodent avec le détecteur ArUco ou à une autre échelle. C'est la sensibilité connue du détecteur, pas l'encodeur ;
  - `scripts/verify-qr.py` : 108 sur 108 ;
  - **de bout en bout** : invitation réelle créée par l'application, SVG extrait de la page, converti en image puis décodé par OpenCV : identique au lien affiché (111 caractères, 45 × 45 modules) ;
  - 4 matrices de référence vérifiées avec OpenCV sont figées dans `test/qr.test.js` (exécuté en CI).

## Non fait (consignes)

Aucune fusion (#15 à #18 intactes), aucun déploiement, aucun secret, rétention non fixée, aucun courriel ni envoi externe, aucun achat, aucune déconnexion.

## Reste à faire et décisions de Matt

1. Fusionner ou non les PR #15 à #18, puis cette PR (après la #17).
2. `CRYPT4_RETENTION_DAYS`.
3. Coolify, OIDC TAKATAK de production et nom de domaine : sans changement.
4. Suite possible sans accès : afficher les alertes dans le client Android de laboratoire, en lisant `/v1/session/alerts` (cela demandera une session web côté mobile, liée à l'OIDC).

## Résultat CI

- PR #19 (base `feature/org-admin-console`, tête `0347153`) : exécution GitHub Actions « CRYPT4 web checks » `48903170179` **réussie**. Node 24, service PostgreSQL 16 ; `npm test` donne **50 réussis, 0 échec, 0 ignoré**, dont le test OIDC avec `jose` réel, le test PostgreSQL des alertes, la mise à niveau SQLite v5 → v6 et les matrices QR de référence ; `npm run build` passe. État de la PR : `clean`.
- **Non fusionnée.** Ordre logique : #17, puis #19 (rebasée sur `main`), selon la décision de Matt. Miroir Drive : `NOTE-CRYPT4-2026-12-11c-alertes-qr.md`. — Taktak
