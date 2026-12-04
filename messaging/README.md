# Laboratoire Matrix de CRYPT4

Le laboratoire démarre une instance Synapse locale pour une seule organisation fictive. Les clients utilisent le moteur cryptographique Matrix Rust fourni par le SDK. L’essai vérifie que deux destinataires déchiffrent un texte de groupe et qu’un fichier fait un aller-retour chiffré, que le serveur ne renvoie que le contenu chiffré et que les envois texte en clair et la création publique sont refusés.

```sh
python -m venv .venv
.venv/bin/pip install -r messaging/requirements.txt
npm --prefix messaging ci
.venv/bin/python messaging/smoke.py
```

Le banc d’essai crée trois utilisateurs et un dossier temporaire, puis arrête le serveur. Pour tester un autre client, utiliser `messaging/lab.py init <dossier> <port>` puis `messaging/lab.py serve <dossier> <port>` et inscrire les comptes fictifs avec `register_new_matrix_user` et le fichier généré.

Le laboratoire utilise SQLite, un port sur la boucle locale et des comptes de test par mot de passe. Il désactive les inscriptions publiques, la fédération et la consultation du répertoire de salons. Il impose un salon privé à la création, un accès sur invitation et le refus des types d’événements texte connus en clair. Le test ne couvre pas les types d’événements arbitraires, les appels, la récupération des clés ou les métadonnées. Il n’accorde aucun accès aux données du portail.

Pour un pilote externe, prévoir une instance ou une frontière de données validée par organisation, PostgreSQL et sauvegardes séparées, TLS, DNS, un service de connexion Matrix relié à TAKATAK, la configuration d’identité de l’app, les règles média et la validation Android. Conserver les clés serveur et les secrets d’administration hors de Git. Vérifier les obligations de la licence AGPL de Synapse pour la configuration de distribution retenue.
