# 2026-12-09 — Rétention / minimisation Loi 25 (destruction des demandes)

Signé : Taktak. Branche `feature/loi25-retention`.

## Pourquoi
La politique de confidentialité promet que les renseignements sont « détruits selon notre calendrier de conservation ». Les tables transitoires (sessions, login_attempts, intake_attempts) étaient déjà purgées, mais les tables durables de renseignements personnels — `intake`, `contact_requests`, `privacy_requests` — n'avaient aucune destruction. Cette passe comble ce trou (handoff §4 « privacy/retention »).

## Ce qui est fait
- `worker/retention.js` : `retentionDays(env)` (lit/valide `CRYPT4_RETENTION_DAYS`, entier 1–3650; sinon `null`) et `purgeExpired(env, now)` qui supprime les lignes dont `created_at <= maintenant − fenêtre` dans les trois tables durables (liste blanche fixe), et renvoie les comptes supprimés.
- **La DURÉE est une décision de Matt** : tant que `CRYPT4_RETENTION_DAYS` n'est pas fixé (ou invalide), la purge est DÉSACTIVÉE — aucune ligne n'est supprimée. Le code n'invente aucune politique.
- Endpoint opérateur `POST /v1/operator/retention/run` (même garde opérateur + même origine que la console) : renvoie `{configured, days, cutoff, deleted:{...}}`, ou `{configured:false}` si non configuré; non-opérateur → 404.
- `scripts/serve.mjs` passe `CRYPT4_RETENTION_DAYS` au runtime.
- Tests : `test/retention.test.js` (unitaire, local, 3/3) + `test/retention-endpoint.test.js` (bout en bout via l'app, en CI : purge si configurée, no-op sinon, non-opérateur refusé).

## À noter / décisions de Matt
- Fixer `CRYPT4_RETENTION_DAYS` (ex. 365) pour activer la destruction. ATTENTION : la purge est basée sur l'âge et supprime aussi les demandes non traitées plus vieilles que la fenêtre — choisir une fenêtre assez longue pour le traitement.
- Déclenchement : deux voies.
  1. Manuel/opérateur : `POST /v1/operator/retention/run` (session opérateur).
  2. Automatisé (cron) : `POST /v1/ops/retention` avec en-tête `Authorization: Bearer <CRYPT4_OPS_TOKEN>`. Désactivé (404) tant que `CRYPT4_OPS_TOKEN` n'est pas fixé; jeton comparé en temps constant; mauvais/absent → 401. `purgeExpired` ne supprime rien tant que `CRYPT4_RETENTION_DAYS` n'est pas fixé.
  Exemple de cron Coolify (quotidien) : `curl -fsS -X POST https://<hôte>/v1/ops/retention -H "Authorization: Bearer $CRYPT4_OPS_TOKEN"`. Ne jamais committer le jeton.

## Reste (bloqué par accès/décision, inchangé)
- Service PostgreSQL Coolify + endpoint + hôte/TLS/sauvegardes : accès Coolify manquant.
- OIDC TAKATAK de production : identifiants réels manquants.
- Remplacement du client PG minimal par `pg` : installation de dépendances bloquée (pas de réseau registre).
- Rabais nouveau client, config SMTP de production : décisions de Matt.
