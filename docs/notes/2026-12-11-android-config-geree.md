# 2026-12-11 — Android : configuration gérée (EMM / MDM)

**Signé :** Taktak
**Branche :** `feature/android-managed-config` (depuis `main` @ `1b60e8a`, indépendante des PR #15, #16 et #17)

## Relecture avant d'agir (2026-12-11, vers 18:05 HNE)

- `main` = `1b60e8a`, inchangé depuis la passe précédente.
- PR ouvertes : #15 `cb9a361`, #16 `d1bc7cb`, #17 `2a342ab`. Aucune n'est fusionnée, et aucune ne touche `android/`.
- Drive : la note de la passe précédente (`NOTE-CRYPT4-2026-12-11-console-admin-0004.md`) nomme cette étape comme la suivante possible sans accès. L'ordre de Matt du 2026-12-11 tient toujours : aucun courriel de session.

## Fait (écart n° 2 face à Threema Work : profil MDM/EMM)

- `res/xml/app_restrictions.xml`, déclaré dans le manifeste (`android.content.APP_RESTRICTIONS`). Six clés :
  - `organization_id`, `organization_name` ;
  - `require_device_lock` ;
  - `minimum_version_code` ;
  - `inactivity_lock_minutes` ;
  - `support_contact`.
  Titres et descriptions en FR (par défaut) et EN.
- `ManagedPolicy.kt` : logique en Kotlin pur.
  - Validation : texte sans caractère de contrôle et de longueur bornée, identifiant au format restreint, entiers bornés. Toute valeur invalide reprend sa valeur par défaut.
  - Barrière d'accès : la mise à jour exigée est vérifiée avant le verrouillage de l'appareil.
  - Expiration après inactivité : une horloge qui recule compte comme expirée.
- `ManagedPolicyReader.kt` : lecture par `RestrictionsManager`, uniquement des clés connues.
- `MainActivity.kt` :
  - application au démarrage et à chaque `ACTION_APPLICATION_RESTRICTIONS_CHANGED` ;
  - écran « Accès suspendu » qui ferme la session Matrix, avec le contact de soutien ;
  - déconnexion après inactivité en arrière-plan, mesurée avec l'horloge monotone `elapsedRealtime`, et seulement si une session était ouverte ;
  - mention « Appareil géré par … ».
- La politique ne peut que **restreindre** : `FLAG_SECURE` et la règle « salons chiffrés seulement » restent toujours actifs. Aucun identifiant matériel n'est lu ni modifié (cadre légitime).
- Tests : `ManagedPolicyTest.kt` (6 tests JUnit 4). `build.gradle.kts` ajoute `testImplementation junit 4.13.2`. Le workflow `android-lab.yml` exécute `:app:testDebugUnitTest` avant `assembleDebug`.
- `android/README.md` : section « Configuration gérée (EMM / MDM) ».

## Vérifié localement

- `ManagedPolicy.kt` et ses tests compilés avec le compilateur Kotlin 2.0.21 embarqué dans Gradle (`/opt/gradle-8.14.3/lib`), puis exécutés avec JUnit 4.13.2 : **6 tests sur 6 OK**.
- Les XML sont bien formés. Toutes les ressources `R.string` et `@string` référencées existent, avec le même jeu de clés en FR et en EN.
- **Non vérifiable localement** : le SDK Android est absent et Maven Central comme `dl.google.com` sont bloqués par la session. La compilation de l'APK, `MainActivity` et le traitement des ressources sont donc confiés à la CI « CRYPT4 Android lab ». Résultat ci-dessous.

## Limites honnêtes

- Pas d'essai sur téléphone ni avec une vraie console EMM : la fonction reste de niveau laboratoire.
- `organization_id` est seulement affiché pour l'instant ; la liaison au compte viendra avec l'OIDC TAKATAK de production.

## Non fait (consignes)

Aucune fusion, aucun déploiement, aucun secret, aucun courriel ni envoi externe, aucun achat. Coolify, OIDC et domaine : sans changement, toujours bloqués côté Matt.

## Résultat CI (reprise après limite d'usage, 2026-12-11, vers 18:55 HNE)

- PR #18 (`feature/android-managed-config`, tête `548250d`) : exécution GitHub Actions « CRYPT4 Android lab » `48894763376` **réussie**.
  - `gradle :app:testDebugUnitTest` réussi : `compileDebugUnitTestKotlin` a compilé `ManagedPolicyTest`, et la tâche de test a tourné (pas « NO-SOURCE »). Le journal n'affiche pas de compte ; les 6 tests ont été vérifiés en local.
  - `gradle :app:assembleDebug -Pcrypt4Arm64=true` réussi : `MainActivity`, `ManagedPolicyReader` et les ressources compilent (SDK 36, aucun avertissement Kotlin `w:`). Artefact `crypt4-android-lab` (APK de débogage, 25 080 408 octets).
- Seul avertissement : `actions/setup-java@v4` est déprécié. Il est sans effet sur ce changement ; passer à la v5 dans une PR séparée.
- `main` = `1b60e8a`, inchangé. PR #15, #16 et #17 toujours ouvertes et non fusionnées ; aucun conflit avec la #18.
- **Non fusionnée** : la décision revient à Matt. Pas d'essai sur téléphone ni avec une console EMM réelle. — Taktak
