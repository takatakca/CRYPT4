# CRYPT4 Lab pour Android

Client Android de laboratoire pour les conversations Matrix sur invitation. Il se connecte uniquement au serveur de test local et conserve la session et ses clés en mémoire. Le client ouvre et envoie uniquement dans les salons qui sont déjà chiffrés. Utiliser des comptes et messages fictifs.

Le workflow GitHub produit un APK de débogage pour les téléphones ARM64. Pour l’essai sur appareil, démarrer le laboratoire de `messaging/` au port 8988, créer deux comptes fictifs et préparer un salon chiffré depuis un client Matrix. Relier le téléphone par USB, exécuter `adb reverse tcp:8988 tcp:8988` et installer l’APK avec `adb install app-debug.apk`. Inviter le compte du téléphone dans le salon depuis le premier client.

Le compte TAKATAK, la distribution Play Store, la persistance des clés et les essais sur téléphone font partie des étapes suivantes.
