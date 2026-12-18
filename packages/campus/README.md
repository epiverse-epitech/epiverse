# packages/campus — campus 2.5D (Julien)

Module Phaser 4 indépendant de React : `createCampusGame(élémentParent, options)` crée le jeu dans
un élément de la page et renvoie de quoi le piloter. L'app Expo le montera sur la page `/campus`.
Le dossier contient aussi un banc d'essai Vite (`index.html` + `dev/`) pour le développer seul.

Prototype en cours. La CI le vérifie à chaque PR (job « Campus 2.5D » : types, tests, build, audit, ajouté par la #210).

## Lancer

```bash
cd packages/campus
npm install
npm run dev        # banc d'essai sur http://localhost:5173 et sur le réseau local
npm run typecheck  # vérification des types
npm run build      # types + build de production dans dist/
npm run atlases    # régénère les atlas de l'avatar depuis resources/ (voir Graphismes)
npm run environment  # régénère l'atlas des lieux (sols, objets) depuis resources/ (voir Campus)
```

Sur téléphone : même Wi-Fi que l'ordinateur, puis ouvrir l'adresse « Network » affichée par
`npm run dev`.

## Lancer avec Docker

Sans Node sur la machine, depuis la racine du dépôt :

```bash
docker compose --profile campus up -d --build campus   # campus seul : http://localhost:8083
docker compose --profile full up -d --build            # tout le produit : http://localhost:8080/campus/
```

L'image (`infra/docker/campus.Dockerfile`) sert la version compilée, comme en production.

### Tester sur téléphone avec Docker

Par défaut, Docker n'ouvre le campus qu'à l'ordinateur lui-même (127.0.0.1). Pour un téléphone
sur le même Wi-Fi :

```bash
CAMPUS_BIND=0.0.0.0 docker compose --profile campus up -d --build campus
```

Puis ouvrir `http://<adresse IP de l'ordinateur>:8083` sur le téléphone. À faire seulement sur un
réseau de confiance : le campus devient visible de tout le Wi-Fi. Si le Wi-Fi isole les appareils
(c'est souvent le cas à l'école), passer par le partage de connexion du téléphone. Pour revenir à
l'accès local, relancer la même commande sans `CAMPUS_BIND`.

Déroulé du test, résultats à noter dans le ticket concerné :

1. un Android (Chrome) et un iPhone (Safari), en portrait puis en paysage ;
2. `?ecran=campus` : toucher pour aller quelque part, maintenir le doigt pour marcher, boutons de caméra ;
3. `?ecran=creation` : formulaire lisible et utilisable au doigt, validation ;
4. `?ecran=mesure` avec 50 avatars : relevé CAMP-01 (voir « Mesurer les FPS »). L'image Docker
   n'a pas l'historique Git : le relevé y affiche le commit « N/A », à noter à la main.

Écrans du banc d'essai (menu sur la page d'accueil) :

- `?ecran=campus` : campus d'Epitech Lyon (parvis → hall → amphithéâtre), déplacements, caméra.
  `&carte=hall` ou `&carte=amphi` démarre directement dans une salle. Dans le hall, la porte du
  « Vestiaire » ouvre l'interface de création par-dessus le campus (`dev/dressingRoom.ts`) ;
  toucher l'accueil prévient l'app (identifiant `ecole`) ;
- `?ecran=creation` : création d'avatar, interface HTML fournie par l'app (`dev/creatorHtml.ts`).

L'interface de création est en HTML (dans l'app : React) et Phaser n'affiche que l'aperçu. Une
version dessinée dans Phaser a été essayée puis écartée : voir le commit 54bd791.

## Mesurer les FPS

Protocole `CAMP-01`, ticket #124. La mesure porte sur la version compilée, jamais sur `npm run dev` :

```bash
npm run build
npm run preview    # adresse « Network » pour le téléphone, sur le même Wi-Fi
```

Ouvrir `?ecran=mesure`, choisir 1, 10 ou 50 avatars, décrire l'appareil puis lancer : 5 s de
préparation et 60 s de mesure, sans toucher l'écran ni changer d'onglet. Le résultat (FPS médian
et p5, durée d'image p95, conditions et durées brutes) se télécharge en JSON, avec un résumé à
copier dans le ticket. Commiter le code avant de mesurer, pour que le relevé désigne un commit
exact. Certains navigateurs, dont Brave, masquent la mémoire ou la carte graphique.

La scène de mesure est le parvis (carte d'arrivée du campus) avec des avatars sur des trajets
fixes et une caméra fixe au zoom ×1. Elle ne mesure ni les gestes ni le suivi de caméra.

```bash
npm test           # calculs de la mesure et trajets
```

## Structure

```
src/index.ts             API publique du module
src/createCampusGame.ts  création et destruction du jeu
src/avatar/              avatar en calques : disposition des feuilles, chargement, animations,
                         tenue composée en une texture (vêtements teintés), conteneur Avatar,
                         catalogue (variantes, couleurs, modèles)
src/assets/              registre des textures (TextureLoader.ts) ; atlases/ : atlas générés par
                         npm run atlases (ne pas modifier à la main)
scripts/build-atlases.mjs  génération des atlas
resources/               export brut des graphismes, non suivi par Git
src/input/               gestes : toucher, maintien, deux doigts
src/camera/              caméra : modes focus et libre, zoom par niveaux (×0,5, ×1, ×2 maximum),
                         gros plan sur l'avatar (cabine d'essayage)
src/ui/                  interface HTML par-dessus le jeu (boutons de caméra)
src/events.ts            événements échangés entre l'interface HTML et le jeu
src/world/               cartes du campus : format (types.ts), plan (grid.ts), image de fond
                         (background.ts), déplacements et chemins (navigation.ts), construction
                         dans la scène (World.ts), cartes d'Epitech Lyon (epitech-lyon/), liste (maps.ts)
src/assets/environment/  atlas des lieux générés par npm run environment (ne pas modifier à la main)
scripts/build-environment.mjs  génération de l'atlas des lieux ; scripts/lib/ : PNG et atlas, partagés
src/scenes/              scènes Phaser (campus, aperçu de création, mesure, compteur de debug)
src/bench/               calculs de la mesure des performances et trajets fixes
dev/benchScreen.ts       écran de mesure des FPS, avec dev/bench.css
test/                    tests lancés par Node (npm test)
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

- parcourt tous les `.json` de `resources/` et garde ceux qui décrivent un export, quel que soit
  le nom du fichier. Les autres sont listés comme ignorés, avec la raison. Deux formats :
  - export de personnage (format de `paperdoll.json` : tailles, directions, poses, animations,
    emplacements) : il donne le corps, calque `body` ;
  - export d'équipement (format de `outfit.json`, l'archive « outfit » de PixelLab) : il donne un
    calque par vêtement (voir Vêtements). Un vêtement qui n'est pas porté sur l'animation de
    marche dans toutes ses directions est ignoré avec un avertissement ;
- l'entité est le dossier sous `textures/entity/` (`player`) ; les images sont cherchées à côté
  du descripteur (`poses/…`, `animations/…`, ou `items/…` pour l'équipement) ;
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

Un nouvel export ne demande donc pas de code de chargement : relancer `npm run atlases` et
committer `src/assets/atlases/`. Une nouvelle variante s'ajoute au catalogue
(`src/avatar/catalog.ts`) pour apparaître dans le formulaire ; un nouveau calque se déclare dans
`src/avatar/layers.ts`. Taille d'affichage : `AVATAR_SCALE` dans `src/avatar/layout.ts`.

L'emplacement `top` (t-shirt blanc) annoncé par `paperdoll.json` n'a jamais eu d'images : le
script l'ignore avec un avertissement. Les vêtements viennent de l'export d'équipement.

### Vêtements

Un seul modèle de personnage (corps nu, `body`), et des vêtements par-dessus, chacun dans son
calque. Ordre d'affichage, de bas en haut (`LAYERS`, repris de `draw_order` de `outfit.json`) :
corps, bas (`bottoms`), chaussures (`shoes`), haut (`top`).

Les vêtements sont **dessinés en blanc** et colorés au rendu : la couleur choisie est multipliée
avec le dessin, ce qui garde ses ombres. Un dessin donne donc toutes les couleurs. L'apparence
(`AvatarLook`) porte une variante par calque et une couleur `#rrggbb` par vêtement ; une couleur
mal formée donne du blanc.

**Une texture par tenue** (`src/avatar/compose.ts`). À la première utilisation d'une apparence,
le corps et les vêtements teintés sont empilés une fois, à 1:1, dans une seule texture (72 images,
environ 1020 × 134 px, 0,5 Mo) ; l'avatar n'affiche qu'un sprite. Avec un sprite par calque, les
calques, rognés différemment, pouvaient se décaler d'un pixel d'écran à l'affichage (avatar à
mi-pixel, zoom ×0,5) : des filets de peau apparaissaient au bord des vêtements. Une seule texture
ne peut pas se décaler par rapport à elle-même, et l'avatar coûte un ordre de dessin au lieu de
quatre. Les avatars de même apparence partagent la texture ; elle est supprimée avec ses
animations quand plus aucun ne la porte (changement de couleur, avatar détruit).

`AVATAR_SCALE` reste à 1 : aux zooms ×1 et ×2 du campus, un pixel du dessin couvre alors un nombre
entier de pixels de l'écran, et le sprite a ses coins calés sur les pixels de l'écran
(`vertexRoundMode` `fullAuto`). À 0,75 (1,5 pixel d'écran au zoom ×2), les pixels du personnage
étaient rendus en 1 ou 2 pixels selon la colonne.

| Calque | Variantes | Description PixelLab |
| --- | --- | --- |
| `top` | `tshirt`, `sweat` | t-shirt blanc à manches courtes ; sweat à capuche blanc, capuche baissée |
| `bottoms` | `pantalon` | pantalon blanc droit, à la cheville |
| `shoes` | `baskets` | baskets basses blanches |

Le catalogue (`src/avatar/catalog.ts`) propose 12 couleurs (`COLOR_OPTIONS`) et 3 modèles tout
faits (`PRESETS`). Les identifiants PixelLab (personnage, vêtements) sont notés hors dépôt, à côté
de l'export brut : ce sont des clés de téléchargement.

Ajouter un vêtement (outil `character_equipment` de PixelLab, sur le personnage nu) :

1. `make_item` avec l'emplacement et une description **blanche, sans motif** ; le nom de l'objet
   devient l'identifiant de la variante (court, sans espace : `tshirt`) ;
2. vérifier les 8 directions, puis `dress_animation` sur l'animation de marche en 8 directions
   (la plus complète : c'est elle que le script garde pour le corps) ;
3. télécharger l'archive « outfit » (`export_asset`, format `outfit`) et la décompresser dans
   `resources/textures/entity/player/<dossier>/` (remplacer l'ancienne : elle contient tous les
   vêtements) ;
4. nettoyer les images des vêtements (ci-dessous), sans regénérer ;
5. `npm run atlases`, puis ajouter la variante à `PART_OPTIONS`.

Coût mesuré (décembre 2026, personnage 64 px, marche de 8 images × 8 directions) : 6 générations
pour dessiner un vêtement, 28 pour le porter sur la marche, soit 34 par vêtement. Faire un seul
vêtement d'abord en essai : le prix de `dress_animation` est proportionnel au nombre de vêtements.

**Défauts des découpes PixelLab.** Les calques des vêtements ne couvrent pas toujours le corps :
sur certaines images, le sous-vêtement gris du corps apparaît par un trou (main sur la cuisse,
nuque, aisselle), la peau de la cheville se voit entre l'ourlet et la chaussure, et quelques
pixels isolés traînent (pixel de pantalon au torse). Les images « dressed » de l'archive ont les
mêmes trous : elles ne servent pas de référence. Les atlas actuels viennent d'images nettoyées
le 2026-12-11 (342 pixels sur 157 images, sans regénération) :

- îlot de ≤ 6 px détaché du vêtement : retiré ;
- sous-vêtement gris visible sous le col : peint dans le haut (au-dessus de la ceinture) ou le bas,
  à la teinte du vêtement de même rang de luminosité, ce qui garde les plis du dessin ;
- peau visible à la cheville (sous la mi-hauteur du pantalon) : peinte dans la chaussure ou le
  bas voisin, à la couleur dominante autour.

L'archive d'origine, les images nettoyées, le journal pixel par pixel et l'outil (Python, Pillow)
sont dans `resources/textures/entity/player/`, hors dépôt. Retouches à la main : modifier les
images de `resources/` (pas les atlas, régénérés à chaque `npm run atlases`).

Le schéma MongoDB (`position.direction`) ne connaît que 4 directions : à la sauvegarde de la
position, étendre l'énumération ou arrondir les diagonales.

## Campus

Premier campus : **Epitech Lyon**, 2 rue du Professeur Charles Appleton (Lyon 7e), bâtiment
partagé avec d'autres écoles. Trois cartes reliées par des portes : le parvis (façade, place,
rue), le hall, l'amphithéâtre. Les étages et les locaux des autres écoles ne sont pas dessinés.

D'après des photos publiques (rassemblées dans `resources/references/epitech-lyon/`, non suivi,
usage interne seulement) : façade blanche, soubassement de pierre, bandeau bleu marine « CAMPUS
LYON », portes vitrées, place plantée ; amphithéâtre avec scène en bois, mur bleu marine, écran,
disques des écoles, oiseau rouge en graffiti, panneau d'hexagones, gradins en bois clair.
**Inventé** faute de photo : tout le hall (accueil, salon, vestiaire, ascenseur, escalier), le
nombre de rangées et les allées de l'amphithéâtre, la disposition exacte du parvis.

Échelle : une tuile = 16 px ≈ 45 cm ; l'avatar (62 px) mesure environ 4 tuiles. Un pixel des
dessins = un pixel du monde, pour l'avatar comme pour le décor (`AVATAR_SCALE = 1`).

### Format d'une carte (`src/world/types.ts`)

- `plan` : une chaîne par rangée de tuiles. Légende commune (`LEGEND`) : sols `m` moquette, `c`
  chêne, `b` béton, `d` dalles, `h` pelouse (infranchissable), `a` asphalte ; murs `W` blanc,
  `N` bleu marine, `F` façade ; `:` embrasure de porte (sol creusé dans le bas d'un mur).
- Murs en 3/4 : un mur qui a du sol juste en dessous montre sa face sur `wallHeight` rangées, puis
  son dessus ; les autres murs ne montrent que leur dessus.
- `props` : objets triés avec l'avatar selon la hauteur de leur pied (sièges, plantes, arbres…),
  avec les cases qu'ils bloquent (`solid`). `solids` : autres cases bloquées (bornes peintes).
- `paint` : décor peint une fois dans l'image de fond (écran, enseignes en police pixel, fenêtres,
  portes, marquages au sol).
- `doors` : y entrer mène à une autre carte (`to`, avec un fondu) ou prévient l'app (`place`) ;
  `spots` : endroits à toucher (accueil) ; `spawns` : points d'arrivée.

Une carte incohérente (rangées de longueurs différentes, caractère inconnu, arrivée dans un
obstacle, porte vers une carte inconnue) arrête la construction avec un message explicite.

Déplacements : toucher le sol calcule un chemin (A* sur les cases, raccourci en ligne droite) ;
maintenir le doigt fait marcher l'avatar vers lui en glissant le long des obstacles.

### Graphismes des lieux (`scripts/build-environment.mjs`, sans dépendance)

Exports bruts PixelLab dans `resources/textures/environment/<lieu>/raw/` (non suivi) :
`tileset-<sol du bas>-<sol du haut>.png` + `.json` (jeu de tuiles Wang 16 px et ses métadonnées),
`obj-<nom>.png` (objet sur fond transparent). `npm run environment` en fait un atlas par lieu dans
`src/assets/environment/` : tuiles `sol/<jeu>/<n>`, objets `objet/<nom>` rognés et ancrés à leur
pied, coins des tuiles dans `meta.tilesets`. Le sol est assemblé en « double grille » : la
limite entre deux sols tombe au bord des cases du plan.

Générés avec PixelLab (offre de l'équipe ; une génération par élément, 18 au total) :

| Élément | Outil | Taille, vue |
| --- | --- | --- |
| moquette ↔ chêne, béton ↔ chêne, dalles ↔ pelouse, asphalte ↔ dalles | `create_topdown_tileset` (standard), jeux chaînés | tuiles 16 px |
| rangée de sièges, pupitre, plante, canapé, escalier, arbre, banc | `create_map_object` | vue de dessus basse (3/4) |
| oiseau en graffiti, panneau d'hexagones, fenêtre sur arbres, porte en bois, porte vitrée | `create_map_object` | vue de face |
| comptoir d'accueil | `edit_image_pixen` (retouche d'un bureau généré) | vue de dessus basse |

Dessinés par le code (`src/world/epitech-lyon/decor.ts`, police `src/world/pixelFont.ts`) :
murs, écran, disques des écoles (couleurs seulement, pas de logos), ascenseur, fenêtres de
façade, bandeau, plaque de rue, bornes, passage piéton. Les identifiants PixelLab des éléments
sont notés à côté des exports, dans `resources/` : pas dans le dépôt.
