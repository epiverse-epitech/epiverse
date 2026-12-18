# Installation à froid — essais chronométrés

**Exigence :** sujet BUILD v4.1.1, « Installation à froid par un tiers » : clone, configuration, installation, build et exécution depuis le README, sur un environnement propre, avec auteur, date, durée, erreurs et révision (voir `docs/programme/plan-de-realisation.md` sur `develop`). Ticket #179. Responsable : Baye.

**État au 18/12/2026 : trois répétitions faites et une installation par un tiers rapportée (T1).** Les répétitions ci-dessous ont été exécutées commande par commande (Baye).

## Règles de mesure, figées pour tous les essais

- **Procédure de référence :** la section d'installation du README désigné pour l'essai, à la révision notée. Un autre document ne fait pas partie de la procédure, même s'il est cité.
- **Action :** une commande tapée dans le terminal, une adresse ouverte (navigateur ou `curl`), ou une modification manuelle d'un fichier ou d'un réglage.
- **Prescrite :** écrite dans la procédure de référence. **Non prescrite :** toute autre action qu'il a fallu faire pour arriver à l'état final.
- **PDR** = actions non prescrites / actions prescrites × 100. Non calculable si aucune action n'est prescrite.
- **Durée :** de la commande de clone jusqu'à l'état final annoncé par la procédure. L'installation des prérequis (Git, Docker, Node) n'est pas chronométrée.
- **Environnement propre :** aucun clone existant, aucune image Docker, cache npm vide.
- Un essai raté est conservé. Une procédure corrigée est rejouée à froid.

## Essais

| Essai | Date | Exécutant | Procédure et révision | Durée | Prescrites | Non prescrites | PDR | Résultat |
|---|---|---|---|---:|---:|---:|---:|---|
| R1 | 18/12/2026 | Baye | README de la PR #211, « Démarrer », produit complet avec Docker — `565e7bc` | 1 min 27 s | 4 | 3 | 75 % | Réussi |
| R2 | 18/12/2026 | Baye | README de `develop`, « Démarrer » — `81d15c6` | 14 s jusqu'à l'échec | 2 | 4 | 200 % | **Échec** : produit non lancé |
| R3 | 18/12/2026 | Baye | README de `main`, « Installation locale », API — `develop` `81d15c6` | 54 s | 12 | 0 | 0 % | Réussi |
| T1 | Rapporté le 18/12/2026 | Belaid | README de `main`, « Installation locale », API, sous macOS | ≈ 10 min | 12 | Aucune signalée | 0 % (déclaré) | Réussi, sans erreur |
| T2 | À faire | Belaid, dans un dossier neuf, chrono en main | README de `main`, « Installation locale » | | | | | |

**T1 :** installation faite par Belaid avant le 18/12 et rapportée le 18/12 : API lancée sans erreur en 10 minutes environ, sous macOS. La révision et le détail des actions n'ont pas été relevés : l'essai T2 les relèvera.

**Environnement des répétitions :** machine Linux du cloud (2 cœurs, 7 Go de mémoire), Git, Docker 29.9 avec Compose 5.7, Node 24.23 et npm 10.9. R1 et R3 partent d'un Docker sans aucune image ; R3 part aussi d'un cache npm vide. R2 a tourné juste après R1 : ses images étaient déjà en cache, sa durée n'est donc pas comparable.

**Limites :** sur un portable, le premier lancement sera plus long : les images du produit complet occupent environ 3 Go sur le disque.

## Détail des actions

### R1 — README de la PR #211, révision `565e7bc`

| # | Action | Prescrite | Résultat |
|---|---|---|---|
| 1 | `git clone --branch infra/campus-docker-203 https://github.com/epiverse-epitech/epiverse.git` | Non : le README ne dit pas comment récupérer le dépôt | 1 s |
| 2 | `cd epiverse` | Non | |
| 3 | `cp .env.example .env` | Oui | |
| 4 | `docker compose up -d` | Oui | 17 s, PostgreSQL, Redis et MongoDB démarrés |
| 5 | `docker compose --profile full up -d --build` | Oui | 67 s, téléchargement et build compris |
| 6 | Ouvrir http://localhost:8080/campus/ | Oui | 200 |
| 7 | Ouvrir http://localhost:8080/api/health | Non : le README ne dit pas comment vérifier l'API | `{"status":"ok"}` |

Ajustement propre à la machine de test, hors PDR : son proxy HTTPS présente son propre certificat, qu'il a fallu ajouter aux trois Dockerfile ; sans lui, `npm ci` échoue dans les builds (`SELF_SIGNED_CERT_IN_CHAIN`, constaté le 11/12). Un poste derrière un proxy d'entreprise ou d'école qui inspecte le HTTPS aurait le même problème. En le comptant, le PDR serait de 100 %.

### R2 — README de `develop`, révision `81d15c6`

| # | Action | Prescrite | Résultat |
|---|---|---|---|
| 1 | `git clone --branch develop https://github.com/epiverse-epitech/epiverse.git` | Non : le README ne dit pas comment récupérer le dépôt | 1 s |
| 2 | `cd epiverse` | Non | |
| 3 | `cp .env.example .env` | Oui | |
| 4 | `docker compose up -d` | Oui | Bases seules : ni API ni campus |
| 5 | `docker compose --profile full up -d --build`, trouvée dans `infra/README.md` | Non | **Échec** : `target web: failed to solve: process "/bin/sh -c install-deps" did not complete successfully: exit code: 254`. `apps/app` n'a pas de `package.json` |
| 6 | Ouvrir http://localhost:8080 | Non | Injoignable |

Même ajustement propre à la machine de test que pour R1.

### R3 — README de `main`, « Installation locale », révision `develop` `81d15c6`

Les 12 commandes du README, exécutées telles quelles et dans l'ordre :

| # | Action | Durée |
|---|---|---:|
| 1 | `git clone https://github.com/epiverse-epitech/epiverse.git` | 1 s |
| 2 | `cd epiverse` | |
| 3 | `git switch develop` | |
| 4 | `cp .env.example .env` | |
| 5 | `docker compose up -d postgres redis mongo` | 19 s |
| 6 | `cd apps/api` | |
| 7 | `cp .env.example .env` | |
| 8 | `npm ci` | 19 s |
| 9 | `npx prisma generate` | 2 s |
| 10 | `npx prisma migrate deploy` | 2 s |
| 11 | `npm run start:dev` | |
| 12 | `curl http://localhost:3000/api/health` → `{"status":"ok"}` | 8 s après l'étape 11 |

Aucune action non prescrite, aucun ajustement. Les valeurs par défaut de `apps/api/.env` correspondent aux bases lancées par Docker : rien à modifier. Remarque : `npm run start:dev` occupe le terminal, la vérification se fait donc dans un second terminal ; le README ne le détaille pas.

Ce chemin lance l'API seule, comme le README de `main` l'annonce. Le produit complet, API et campus, passe par le profil Docker `full` de la PR #211 (essai R1).

## Frictions et corrections

Reportées dans le [Delta Log](Delta-Log.md), lignes DL-11 à DL-14.

## Protocole de l'essai par un tiers (T1)

1. **Exécutant :** un membre, sur sa propre machine, sans dossier `epiverse`.
2. **Avant le chrono :** installer les prérequis du README (Git, Docker avec Compose, Node 24.9 ou plus) et noter l'OS et les versions : `git --version`, `docker --version`, `node -v`.
3. **Chrono :** démarrer à la commande `git clone`. Suivre uniquement la section « Installation locale » du README de https://github.com/epiverse-epitech/epiverse.
4. **Pendant :** noter la durée des étapes longues, chaque action qui n'est pas écrite dans le README et chaque erreur, avec son message exact.
5. **Fin :** arrêter le chrono quand `curl http://localhost:3000/api/health` répond `{"status":"ok"}`. Noter la révision : `git rev-parse HEAD`.
6. **Après :** ajouter une ligne au tableau des essais, même en cas d'échec, et une ligne au Delta Log pour chaque friction.
