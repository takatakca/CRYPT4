# CRYPT4 Lab pour Android

Client Android de laboratoire pour les conversations Matrix sur invitation. Il se connecte uniquement au serveur de test local et conserve la session et ses clés en mémoire. Le client ouvre et envoie uniquement dans les salons qui sont déjà chiffrés. Utiliser des comptes et messages fictifs.

Le workflow GitHub produit un APK de débogage pour les téléphones ARM64. Pour l’essai sur appareil, démarrer le laboratoire de `messaging/` au port 8988, créer deux comptes fictifs et préparer un salon chiffré depuis un client Matrix. Relier le téléphone par USB, exécuter `adb reverse tcp:8988 tcp:8988` et installer l’APK avec `adb install app-debug.apk`. Inviter le compte du téléphone dans le salon depuis le premier client.

Le compte TAKATAK, la distribution Play Store, la persistance des clés et les essais sur téléphone font partie des étapes suivantes.

## Configuration gérée (EMM / MDM)

L’application déclare des *managed configurations* Android (`res/xml/app_restrictions.xml`). Une organisation peut les pousser avec son EMM (par exemple Android Enterprise, Intune, Ivanti) :

| Clé | Type | Effet |
|---|---|---|
| `organization_id` | texte | Identifiant CRYPT4 de l’organisation (lettres, chiffres, `.`, `-`, `_` ; 64 caractères au plus). Affiché seulement pour l’instant, il servira à lier le compte. |
| `organization_name` | texte | Affiche « Appareil géré par … ». |
| `require_device_lock` | booléen | Bloque l’application tant que l’appareil n’a pas de verrouillage d’écran. |
| `minimum_version_code` | entier | Bloque les versions plus anciennes jusqu’à la mise à jour. |
| `inactivity_lock_minutes` | entier (0 à 1440) | Ferme la session après ce nombre de minutes en arrière-plan (horloge monotone). |
| `support_contact` | texte | Contact affiché sur l’écran de blocage. |

Les valeurs invalides reprennent leur valeur par défaut. Un changement de politique est appliqué immédiatement (`ACTION_APPLICATION_RESTRICTIONS_CHANGED`) ; un blocage ferme la session Matrix. La politique ne peut que **restreindre** : le blocage des captures d’écran (`FLAG_SECURE`) et la règle « salons chiffrés seulement » restent toujours actifs. Aucune fonction ne lit ni ne modifie d’identifiant matériel.

La logique (`ManagedPolicy.kt`) est en Kotlin pur et testée sur la JVM (`./gradlew :app:testDebugUnitTest`, également exécuté par le workflow GitHub). Sans essai sur téléphone ou console EMM réelle, cette fonction reste de niveau laboratoire.
