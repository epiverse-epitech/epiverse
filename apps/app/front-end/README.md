# Epiverse — Front-end

Application web Vite + React **18.3.1** + TypeScript strict, routée avec React Router 7, avec ESLint.
Adaptation web responsive du design mobile fourni : palette bleu marine / cyan / bleu clair, onboarding en deux colonnes sur desktop et dashboard avec navigation latérale. Sur mobile, le dashboard utilise une barre de navigation inférieure.

## Parcours disponibles

- Accueil et exploration directe de la démo.
- Inscription, connexion et vérification email simulées.
- Sélection du rôle, profil, au moins trois centres d’intérêt, notifications.
- Confirmation de demande pour les rôles mentor et association.
- Dashboard étudiant, recherche d’événements, détails et agenda.
- Stages filtrables par catégorie et liste des stages enregistrés.
- Profils mentors de démonstration et préférences du profil.

Les données sont fictives et les états restent en mémoire : un rechargement réinitialise la démo. Aucun compte n’est créé, aucun email ni demande n’est envoyé. Utiliser des données fictives dans les formulaires. Le mot de passe est effacé de l’état après soumission.

Référence : [Figma mobile](https://www.figma.com/design/h3dEq1jxGALilFNKoPRhTg/smth?node-id=0-1). Adaptation réalisée à partir de la capture fournie, le fichier Figma n’étant pas accessible via les outils disponibles.

## Démarrage

Prérequis : Node.js 20.19+ ou 22.12+ et npm (Node 24 utilisé par la CI).

```bash
cd apps/app/front-end
npm ci
cp .env.example .env   # optionnel : VITE_API_URL par défaut http://localhost:3000/api
npm run dev
```

Ouvrir l’URL affichée par Vite, généralement http://localhost:5173.

## Configuration

Seules les variables préfixées `VITE_` sont exposées au bundle client. Les lire via `src/config/env.ts`, jamais via `import.meta.env` directement.

| Variable | Requis | Défaut | Rôle |
|---|---|---|---|
| `VITE_API_URL` | Non | `http://localhost:3000/api` | URL de base de l’API, préfixe `/api` inclus |

## Commandes

```bash
npm run lint        # ESLint
npm run typecheck   # Vérification TypeScript
npm run build       # Vérification TypeScript et génération de dist/
npm run preview     # Servir le build localement
```

## Structure

```text
src/main.tsx                Point d’entrée : monte le RouterProvider (StrictMode)
src/app/                    Routeur (router.tsx) et providers racine (RootLayout)
src/config/env.ts           Accès typé à l’environnement (VITE_API_URL)
src/shared/api/             Client HTTP typé (client.ts), contrats d’erreur, endpoints
src/shared/ui/              Composants transverses : Icon, Planet, modale partagée
src/features/auth/          Contexte d’authentification (profil + session de démo)
src/features/onboarding/    Écran d’accueil et parcours d’inscription/connexion (/)
src/features/dashboard/     Layout, en-tête, et pages routées (/app, /app/stages, …)
src/data/fixtures.ts        Données fictives typées (stages, événements, mentors)
src/styles/                 tokens.css, global.css, app.css
public/                     Fichiers statiques
vite.config.ts              Configuration Vite
```

### Routes

| Chemin | Écran |
|---|---|
| `/` | Accueil + onboarding (inscription, connexion, exploration démo) |
| `/app` | Dashboard — Accueil |
| `/app/stages` | Stages |
| `/app/mentors` | Mentors |
| `/app/profil` | Profil |

Les routes `/app/*` exigent une session (créée en terminant l’onboarding, en se connectant, ou via « Explorer la démo ») ; sinon elles redirigent vers `/`.

### État de la connexion à l’API

La couche client (`src/shared/api/`) est prête et typée sur le contrat d’erreur de l’API, mais **aucun endpoint métier n’existe encore côté back** (seul `GET /api/health` est disponible). Les écrans consomment donc pour l’instant les fixtures de `src/data/`, et les actions d’authentification (`register`/`login` dans `features/auth`) sont des stubs : ils prendront leur implémentation réelle, au même emplacement, dès que les routes correspondantes seront livrées. Les données restent en mémoire : un rechargement réinitialise la démo. Aucune fonctionnalité IA ou 3D n’est encore implémentée.

> Déploiement SPA : `createBrowserRouter` suppose un repli serveur vers `index.html` pour toute route. `vite dev`/`preview` le font ; à coordonner avec l’infra pour la production (Caddy).

La CI dédiée `front-end.yml` vérifie le lint, les types et le build. Les workflows et images Docker historiques ciblent encore Expo dans `apps/app` ; leur adaptation au déploiement Vite reste à coordonner avec l’équipe infrastructure.
