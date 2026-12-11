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

- `?ecran=campus` : carte, déplacements, caméra. Toucher une maison y fait aller l'avatar ; la
  « Cabine d'essayage » ouvre l'interface de création par-dessus le campus (`dev/dressingRoom.ts`) ;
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

La scène de mesure est la carte du campus avec des avatars sur des trajets fixes et une caméra
fixe au zoom ×1. Elle ne mesure ni les gestes ni le suivi de caméra.

```bash
npm test           # calculs de la mesure et trajets
```

## Structure

```
src/index.ts             API publique du module
src/createCampusGame.ts  création et destruction du jeu
src/avatar/              avatar en calques : disposition des feuilles, graphismes provisoires,
                         animations, conteneur Avatar, catalogue (variantes, couleurs, modèles)
src/input/               gestes : toucher, maintien, deux doigts
src/camera/              caméra : modes focus et libre, zoom par niveaux (×0,5, ×1, ×2 maximum),
                         gros plan sur l'avatar (cabine d'essayage)
src/ui/                  interface HTML par-dessus le jeu (boutons de caméra)
src/events.ts            événements échangés entre l'interface HTML et le jeu
src/world/               carte provisoire (chemins, fontaine, arbres, maisons)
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

Les graphismes actuels sont provisoires, dessinés par code (`src/avatar/placeholderArt.ts`), en
niveaux de gris pour être recolorés par teinte. Un vrai pack (CC0 de préférence ; en CC-BY ou
CC-BY-SA, noter l'attribution ici) remplacera les data URL par des fichiers PNG au même format :
une ligne par direction (bas, gauche, droite, haut), 2 images de repos puis 4 de marche, en 32 × 48.
