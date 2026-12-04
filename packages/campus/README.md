# packages/campus — campus 2.5D (Julien)

Module Phaser 4 indépendant de React : `createCampusGame(élémentParent, options)` crée le jeu dans
un élément de la page et renvoie de quoi le piloter. L'app Expo le montera sur la page `/campus`.
Le dossier contient aussi un banc d'essai Vite (`index.html` + `dev/`) pour le développer seul.

Prototype en cours (branche `feature/EPI-459-avatar-poc`) : hors CI pour l'instant.

## Lancer

```bash
cd packages/campus
npm install
npm run dev        # banc d'essai sur http://localhost:5173 et sur le réseau local
npm run typecheck  # vérification des types
npm run build      # types + build de production dans dist/
npm run atlases    # régénère les atlas de l'avatar depuis resources/ (voir Graphismes)
```

Sur téléphone : même Wi-Fi que l'ordinateur, puis ouvrir l'adresse « Network » affichée par
`npm run dev`.

Écrans du banc d'essai (menu sur la page d'accueil) :

- `?ecran=campus` : carte, déplacements, caméra. Toucher une maison y fait aller l'avatar ; la
  « Cabine d'essayage » ouvre l'interface de création par-dessus le campus (`dev/dressingRoom.ts`) ;
- `?ecran=creation` : création d'avatar, interface HTML fournie par l'app (`dev/creatorHtml.ts`).

L'interface de création est en HTML (dans l'app : React) et Phaser n'affiche que l'aperçu. Une
version dessinée dans Phaser a été essayée puis écartée : voir le commit 54bd791.

## Structure

```
src/index.ts             API publique du module
src/createCampusGame.ts  création et destruction du jeu
src/avatar/              avatar en calques : disposition des feuilles, chargement, animations,
                         conteneur Avatar, catalogue (variantes, modèles)
src/assets/              registre des textures (TextureLoader.ts) ; atlases/ : atlas générés par
                         npm run atlases (ne pas modifier à la main)
scripts/build-atlases.mjs  génération des atlas
resources/               export brut des graphismes, non suivi par Git
src/input/               gestes : toucher, maintien, deux doigts
src/camera/              caméra : modes focus et libre, zoom par niveaux (×0,5, ×1, ×2 maximum),
                         gros plan sur l'avatar (cabine d'essayage)
src/ui/                  interface HTML par-dessus le jeu (boutons de caméra)
src/events.ts            événements échangés entre l'interface HTML et le jeu
src/world/               carte provisoire (chemins, fontaine, arbres, maisons)
src/scenes/              scènes Phaser (campus, aperçu de création, compteur de debug)
dev/main.ts              banc d'essai (joue le rôle de l'app) : choix de l'écran
dev/avatarForm.ts        formulaire HTML de l'avatar (catalogue → boutons et pastilles), avec dev/creator.css
dev/creatorHtml.ts       écran de création (aperçu + formulaire)
dev/dressingRoom.ts      cabine d'essayage (formulaire par-dessus le campus, gros plan sur l'avatar)
```

## Graphismes

Les exports bruts (PixelLab : un descripteur JSON et une image par pose ou image d'animation, et
par calque) se déposent dans `resources/textures/entity/<entité>/…`, par exemple
`resources/textures/entity/player/idle/layers/`. Ce dossier n'est pas suivi par Git.
`npm run atlases` en fait des atlas de textures dans `src/assets/atlases/`, suivis par Git : c'est
la seule chose que l'app charge.

Le dossier brut n'existe que sur la machine de qui a fait l'export : le conserver ailleurs (projet
source, espace partagé), sinon les atlas ne pourront plus être régénérés. Origine et licence du
modèle : à renseigner ici (attribution si CC-BY ou CC-BY-SA).

### Script (`scripts/build-atlases.mjs`, sans dépendance)

- parcourt tous les `.json` de `resources/` et garde ceux qui décrivent un export (tailles,
  directions, poses, animations, emplacements : le format de `paperdoll.json`, quel que soit le
  nom du fichier). Les autres sont listés comme ignorés, avec la raison ;
- l'entité est le dossier sous `textures/entity/` (`player`) ; les images sont cherchées à côté
  du descripteur (`poses/…`, `animations/…`) ;
- produit un atlas par entité, calque et variante, nommé `<entité>_<calque>_<variante>`
  (`player_body_base.png` + `.json`, format « JSON hash » de Phaser). Deux exports qui
  donneraient le même nom arrêtent le script ;
- rogne chaque image à sa partie visible : `idle/<direction>` et `walk/<direction>/<numéro>`,
  directions de l'app (`down`, `down-right`…). Le point d'ancrage de chaque image est placé sous
  les pieds : Phaser l'applique à chaque image d'animation, quelle que soit la toile (64 px au
  repos, 88 ou 84 px en marche) ;
- écrit dans le bloc `meta` de chaque atlas son nom, son entité, son calque, sa variante, son
  export d'origine et la silhouette mesurée sur les poses de repos (largeur, hauteur, pieds) ;
- produit des fichiers identiques à partir des mêmes images (diffs propres), et s'arrête avec un
  message clair si un export est incohérent (direction inconnue, image d'une autre taille que sa
  toile, PNG autre que RGBA 8 bits).

### Registre (`src/assets/TextureLoader.ts`)

Au démarrage, l'app parcourt `src/assets/atlases/`, vérifie chaque atlas (images, bloc `meta`,
fichier PNG présent) et range les valides dans `TextureLoader.registry`, par nom. Un atlas
invalide est écarté avec un avertissement dans la console.

```ts
TextureLoader.registry.player_body_base; // entrée ou undefined
TextureLoader.get('player_body_base');   // entrée, ou erreur explicite
TextureLoader.ofEntity('player');        // toutes les textures du joueur
TextureLoader.preload(scene, entrées);   // dans preload() : déclare les atlas à Phaser
```

Une entrée donne la clé Phaser (`key`), l'entité, le calque, la variante, les noms d'images et la
silhouette. L'avatar prend les textures de l'entité `player` dont le calque est déclaré dans
`src/avatar/layers.ts`.

Un nouvel export ou une nouvelle variante ne demande donc aucun changement de code : relancer
`npm run atlases` et committer `src/assets/atlases/`. Seul un nouveau calque (vêtements) se déclare
dans `src/avatar/layers.ts`, avec ses libellés dans `src/avatar/catalog.ts`. Taille d'affichage :
`AVATAR_SCALE` dans `src/avatar/layout.ts`.

Vêtements : l'emplacement `top` (t-shirt blanc) annoncé par `paperdoll.json` n'a pas encore
d'images ; le script l'ignore avec un avertissement. Hypothèse, à vérifier sur un vrai export : ses
images seront rangées comme celles de la silhouette, le dossier du calque en dernier
(`animations/2_Walking/south/top/1_white_t-shirt/00.png`, `poses/top/1_white_t-shirt/south.png`).

Le schéma MongoDB (`position.direction`) ne connaît que 4 directions : à la sauvegarde de la
position, étendre l'énumération ou arrondir les diagonales.
