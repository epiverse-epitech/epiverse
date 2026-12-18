# EpiVerse

EpiVerse réunit les activités du campus dans une application étudiante. On pourra y rejoindre un événement, trouver un mentor ou retrouver des amis dans un campus virtuel.

**[Mes tâches](https://github.com/epiverse-epitech/epiverse/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22type%3Atache%22%20assignee%3A%40me)** · **[Fonctionnalités](docs/pilotage/exigences-MVP.md)** · **[Lancer le projet](#installation-locale)** · **[Suivi Epitech](reporting/README.md)**

## Où en est le projet ?

Sur [develop](https://github.com/epiverse-epitech/epiverse/tree/develop), tu peux tester l’inscription via l’API et explorer le prototype du campus séparément. L’interface et la connexion des deux restent en cours d’intégration.

[Priorités de l’équipe](https://github.com/epiverse-epitech/epiverse/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22type%3Atache%22%20label%3A%22prio%3AP0%22) · [Qui fait quoi ?](docs/pilotage/README.md)

Pour contribuer, pars de `develop`. Indique ton avancement dans ton ticket et ajoute le lien vers ta [pull request](https://github.com/epiverse-epitech/epiverse/pulls) pour la relecture.

## Installation locale

Prépare Git, Docker avec Compose et Node.js 24.9 ou plus avec npm. Dans un nouveau dossier, récupère le code une seule fois.

```bash
git clone https://github.com/epiverse-epitech/epiverse.git
cd epiverse
git switch develop
```

### Explorer le campus

Depuis la racine du dépôt, lance le prototype sans base de données.

```bash
cd packages/campus
npm ci
npm run dev
```

Ouvre l’adresse locale affichée par Vite. Choisis le campus, touche une destination pour déplacer ton avatar et ouvre la cabine d’essayage pour changer de tenue.

### Tester l’API

Depuis la racine du dépôt, sur une installation neuve, lance Docker puis exécute ces commandes.

```bash
cp .env.example .env
docker compose up -d postgres redis mongo
cd apps/api
cp .env.example .env
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Laisse ce terminal ouvert. Dans un **second terminal**, vérifie que l’API répond.

```bash
curl http://localhost:3000/api/health
```

Résultat attendu : `{"status":"ok"}`. Ouvre ensuite [la documentation interactive](http://localhost:3000/api/docs) pour tester les routes.

[Guide de l’équipe](docs/pilotage/README.md) · [Tests et intégration continue](https://github.com/epiverse-epitech/epiverse/actions) · [Ancien README du FU2](https://github.com/epiverse-epitech/epiverse/blob/b5c4e06d79a88a937d5033c324cfe4830eb8da87/README.md)
