# 2026-12-09 — État vérifié, blocages précis, concurrent Threema Work

**Signé :** Taktak
**Branche :** `docs/competitor-threema-blockers` (depuis `main` @ `8a9f34f`)

## État vérifié en direct (2026-12-09, vers 09:00 HNE)

| Élément | Constat |
|---|---|
| PR #10 (PostgreSQL) | fusionnée le 2026-12-06 13:14 UTC par `takatakca` |
| PR #12 (limite d'abus) | fusionnée le 2026-12-07 09:39 UTC par `takatakca` (migration renumérotée 0003) |
| PR #13 (Loi 25, langues, commerce) et #14 (`/readyz` couvre 0003) | fusionnées |
| `main` | `8a9f34f` (fusion de la PR #14), CI « CRYPT4 web checks » `48145429534` **verte** |
| PR ouverte | #15 « Law 25 retention/destruction » (`feature/loi25-retention` @ `3a12c9d`), état `clean`, CI `verify` verte, **non fusionnée** (attend Matt) |
| Issues ouvertes | aucune |
| `https://mimt.ca/securise/` et `/en/secure/` | HTTP 200, toujours « projet pilote Android sur invitation, fonctions en développement » |
| Service CRYPT4 de production | aucun trouvé en ligne |

## Fait dans cette passe (sans fusion ni Coolify)

- `docs/COMPETITOR-THREEMA-WORK.md` : analyse du concurrent direct Threema Work (positionnement, administration, MDM, prix publics 3 $ et 5 $ US par utilisateur et par mois, OnPrem sur demande), comparaison avec l'état réel du dépôt et les prix CRYPT4, différenciateurs honnêtes, écarts à combler, mention d'Element/Matrix. Sources datées.
- Handoff : en-tête de base vérifiée mis à jour, et liste des actions attendues de Matt (ci-dessous). Pour éviter un conflit avec la PR #15, la zone qu'elle modifie n'a pas été touchée.

## Ce qui bloque — et ce qu'il faut de Matt, précisément

### A. Décisions (aucun accès requis, une réponse suffit)

1. **Fusionner la PR #15** (rétention Loi 25) : oui ou non.
2. **Valeur de `CRYPT4_RETENTION_DAYS`** : nombre de jours de conservation des demandes (`intake`, `contact_requests`, `privacy_requests`). Tant qu'elle n'est pas fixée, rien n'est supprimé. Attention : la purge se fait par âge et supprime aussi les demandes non traitées plus vieilles que la fenêtre.
3. **Rabais nouveau client** : la note du 2026-12-07 dit « aucun ». À confirmer, ou à remplacer par un montant.
4. **Architecture de messagerie** : construire sur Matrix (serveur maison) ou s'appuyer sur Element Server Suite. C'est la condition pour démarrer le client de production.
5. **Positionnement prix** : 1 000 $/mois et 5 000 $ / 6 mois se comparent à 3 à 5 $ US par siège chez Threema Work. Il faut confirmer ce que le forfait inclut (appareil, ligne, données, accompagnement) pour le décrire sur la page des offres.

### B. Accès ou gestes administrateur (impossibles depuis la session)

1. **Coolify** : jeton API valide (côté MIMT, `COOLIFY_TOKEN` répond toujours HTTP 401 selon `mimtcaapp#128`) ou action directe de Matt dans le tableau de bord pour :
   - créer la ressource PostgreSQL auto-hébergée et le service CRYPT4 (Dockerfile) ;
   - variables secrètes : `DATABASE_URL`, `CRYPT4_ORIGIN`, `CRYPT4_TRUSTED_PROXY_HOPS=1`, `CRYPT4_RETENTION_DAYS`, SMTP (Gmail `smtp.gmail.com:587`, décidé le 2026-12-07, valeurs saisies par Taktak directement dans Coolify) ;
   - domaine et certificat TLS ;
   - sauvegarde PostgreSQL et test de restauration ;
   - tâche planifiée d'appel opérateur pour la purge de rétention.
2. **TAKATAK OIDC de production** : émetteur exact, `client_id` (et secret s'il est confidentiel) et URL de rappel autorisée (`<origine>/auth/callback`). Rien de ceci n'est à envoyer par chat ou courriel : à saisir dans Coolify.
3. **Origine publique de CRYPT4** : nom d'hôte de production à confirmer (le blueprint ne contient que des propositions).
4. **Fusion des PR par l'agent** : le contrôle de permissions de la session refuse les fusions. Matt fusionne lui-même, ou autorise explicitement les fusions dans les réglages de la session.

### C. Limites techniques de la session (consignées)

- Pas d'accès au registre npm : le client PostgreSQL minimal ne peut pas encore être remplacé par `pg`.
- **SMTP impossible depuis la session** : aucun identifiant SMTP, et le nom `smtp.gmail.com` ne se résout pas (`ENOTFOUND`, test du 2026-12-09). Le courriel « TERMINÉ — CRYPT4 » à takatak@muse.ai n'est donc **pas envoyé**, et il n'est pas envoyé par une autre voie (pas de Gmail), conformément à la règle.

## Suite après les réponses de Matt

1. Fusion de la PR #15, puis fixation de la rétention.
2. Déploiement Coolify, puis vérification en direct : SHA servi, `/healthz`, `/readyz` (5 tables), connexion TAKATAK réelle, isolation des organisations.
3. Formulaire public activé seulement après accord séparé.
4. Console d'administration client et profil MDM (écarts prioritaires face à Threema Work).
