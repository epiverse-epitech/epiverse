# Recherche et choix d'un éditeur de carte pour le campus 2.5D

- **Projet :** EpiVerse
- **Périmètre :** conception des cartes et environnements du campus 2.5D
- **Moteur cible :** Phaser 4 (le package `packages/campus` utilise actuellement Phaser 4.2.1)
- **Statut :** recommandation technique — à valider par l'équipe avant adoption définitive
- **Date de recherche :** 17 décembre 2026

## 1. Objectif

Identifier un outil de conception de niveaux qui permette de créer visuellement la carte du campus (sols, chemins, bâtiments, végétation, zones et objets interactifs), sans coût de licence, avec un code source ouvert et un format exploitable par Phaser 4.

L'outil recherché doit convenir à une petite équipe, être accessible pour démarrer, et éviter de lier le projet à un moteur de jeu différent de Phaser.

## 2. Besoin du projet

Le dépôt contient déjà un module indépendant `packages/campus` basé sur Phaser 4. Le prototype comprend notamment un avatar animé, des déplacements, une caméra et une carte provisoire.

À la date de cette recherche :
- la carte du prototype est générée par code dans `src/world/placeholderMap.ts` ;
- les graphismes de l'avatar sont provisoires ;
- le README du module indique qu'un véritable pack graphique devra remplacer ces éléments ;
- la PR #200 indique que le prototype conserve volontairement une vue orthogonale (grille carrée), alors que des documents de conception mentionnent encore une carte isométrique. Ce point de direction artistique / projection doit donc rester une décision d'équipe distincte du choix de l'éditeur.

Le besoin immédiat est de choisir un outil pour concevoir les cartes et préparer leur intégration, pas de remplacer Phaser ni de réécrire le prototype.

## 3. Outils étudiés

Les outils ont été comparés selon cinq critères : gratuité, code source ouvert, simplicité de prise en main, prise en charge de l'isométrique et compatibilité pratique avec Phaser via un format exportable.

| Outil | Gratuit et open source | Perspectives / export | Compatibilité Phaser | Évaluation pour EpiVerse |
|---|---|---|---|---|
| **Tiled Map Editor** | Oui — GPL-2.0+ (logiciel) | Orthogonal, isométrique, hexagonal ; export JSON | Phaser sait charger les tilemaps Tiled au format JSON | **Meilleur choix global** : couvre les deux orientations envisagées et dispose d'un chemin d'intégration documenté |
| **LDtk** | Oui — MIT | Éditeur 2D orienté grille carrée ; export JSON | Format JSON exploitable, mais nécessite un adaptateur / une intégration spécifique | Interface moderne et fonctionnalités pratiques, mais pas adapté si l'équipe confirme l'isométrique |
| **Ogmo Editor 3** | Oui — open source | Éditeur de niveaux 2D et export de données | Intégration à construire côté Phaser | Option légère, mais moins convaincante pour ce besoin en raison d'un chemin Phaser moins direct et de la prise en charge isométrique non établie dans cette recherche |

### 3.1 Tiled Map Editor

- Site officiel : https://www.mapeditor.org/
- Code source : https://github.com/mapeditor/tiled
- Documentation : https://doc.mapeditor.org/
- Téléchargement macOS : https://thorbjorn.itch.io/tiled

Tiled est un éditeur de cartes 2D libre et open source. Il permet de travailler avec plusieurs couches, des tilesets, des objets et des propriétés personnalisées. Il prend en charge les cartes orthogonales, isométriques et hexagonales, et peut exporter les cartes en JSON.

**Points forts**
- Fonctionne sur macOS, Windows et Linux.
- Permet de commencer avec une carte orthogonale puis de passer à l'isométrique si cette orientation est retenue.
- Les couches permettent de séparer le sol, les éléments de décor, les bâtiments et les objets de gameplay.
- Les objets et propriétés personnalisées peuvent décrire des points d'intérêt, des zones de collision, des entrées ou des déclencheurs.
- Le format JSON peut être chargé directement par le système de tilemaps de Phaser.

**Limites**
- Il faut apprendre les notions de grille, tileset, couches et ordre de rendu.
- Tiled est un éditeur de cartes : il ne dessine pas automatiquement les illustrations. Il faut créer ou obtenir les sprites et tilesets séparément.
- La licence du logiciel (GPL-2.0+) est distincte des licences des images et tilesets importés. Chaque pack graphique devra être vérifié et crédité selon sa propre licence.

### 3.2 LDtk

- Site : https://ldtk.io/
- Présentation / téléchargement : https://deepnight.itch.io/ldtk
- Code source : https://github.com/deepnight/ldtk

LDtk est un éditeur de niveaux moderne, gratuit et open source sous licence MIT. Il propose notamment des couches, des entités et des règles d'auto-layering. Son format JSON peut être lu par différents moteurs et frameworks.

**Points forts**
- Interface moderne et approche guidée.
- Couches d'entités et propriétés structurées.
- Auto-layering utile pour peindre rapidement des environnements.
- Licence MIT.

**Limite déterminante**
- LDtk est conçu autour d'une grille carrée et ne prend pas en charge les cartes isométriques. Il est donc moins flexible que Tiled pour la direction 2.5D envisagée.

### 3.3 Ogmo Editor 3

- Site : https://ogmo-editor-3.github.io/

Ogmo Editor est un éditeur de niveaux 2D open source et relativement léger. Il peut être une alternative pour des niveaux simples, mais cette recherche n'a pas établi un flux d'intégration isométrique et Phaser aussi direct que celui disponible avec Tiled. Il n'est donc pas retenu pour le moment.

## 4. Décision recommandée

**Je recommande d'utiliser Tiled Map Editor pour concevoir les cartes du campus EpiVerse.**

Cette recommandation repose sur les raisons suivantes :

1. **Aucun coût obligatoire :** Tiled est gratuit et son code source est ouvert.
2. **Adapté au besoin 2.5D :** il prend en charge les cartes orthogonales et isométriques. Cela permet de ne pas bloquer l'équipe tant que la projection finale n'est pas arbitrée.
3. **Intégration Phaser documentée :** Phaser 4 sait lire les données de tilemap Tiled au format JSON et prend en charge les orientations orthogonale, isométrique, hexagonale et staggered.
4. **Organisation du monde :** les couches et objets permettent de séparer les éléments visuels des informations utiles au gameplay.
5. **Évolutivité :** le même outil pourra servir à faire évoluer la carte provisoire sans changer de moteur.

Ce choix concerne **l'éditeur de carte**, pas le moteur de rendu : Phaser reste responsable de l'affichage, des animations, des déplacements, des collisions et des interactions en jeu.

## 5. Flux de travail proposé

1. Installer Tiled sur macOS.
2. Créer un petit projet de test et choisir provisoirement une orientation de carte.
3. Préparer ou sélectionner un tileset dont la licence autorise l'utilisation dans le projet.
4. Construire une petite zone représentative du campus avec des couches distinctes, par exemple :
   - `ground` : herbe, sol et chemins ;
   - `environment` : arbres, bancs, lampadaires et décor ;
   - `buildings` : bâtiments et éléments architecturaux ;
   - `collision` : zones non traversables ;
   - `interactions` : entrées, points d'intérêt et zones déclenchant une action.
5. Exporter la carte au format JSON.
6. Charger le JSON et les images du tileset dans une scène Phaser 4 de test.
7. Vérifier l'ordre de rendu, le positionnement de l'avatar, les collisions et le comportement sur les tailles d'écran ciblées.
8. Après validation, versionner les fichiers de carte, tilesets et crédits/licences dans le dépôt.

Les noms de couches ci-dessus sont une convention proposée, pas une structure déjà implémentée.

## 6. Périmètre de cette décision

**Inclus**
- Comparaison de trois éditeurs gratuits et open source.
- Sélection recommandée de Tiled.
- Proposition d'un flux de travail Tiled → JSON → Phaser 4.

**Non inclus**
- Installation de Tiled sur les postes de l'équipe.
- Création d'une carte de campus finale.
- Création ou achat de sprites et de tilesets.
- Modification du code Phaser existant.
- Décision finale entre projection orthogonale et isométrique.
- Validation des licences des futurs packs graphiques.

## 7. Prochaine étape technique

Créer une preuve de concept limitée dans `packages/campus` :
- une petite carte exportée depuis Tiled en JSON ;
- un tileset libre avec licence identifiée ;
- le chargement de la carte dans une scène Phaser 4 ;
- au moins une couche de décor et une zone de collision ;
- une vérification du positionnement et de l'ordre de rendu de l'avatar.

Cette preuve de concept permettra de confirmer le flux de bout en bout avant de migrer la carte provisoire.

## 8. Sources

### Sources officielles
- Tiled — site officiel et fonctionnalités : https://www.mapeditor.org/
- Tiled — dépôt et code source : https://github.com/mapeditor/tiled
- Tiled — documentation des formats de carte et JSON : https://doc.mapeditor.org/
- Tiled — licence GPL : https://github.com/mapeditor/tiled/blob/master/LICENSE.GPL
- Phaser 4 — Tilemap API : https://phaser.io/oss/docs/api-documentation/class/tilemaps-tilemap
- Phaser — guide officiel des tilemaps : https://www.phaser.io/oss/docs/phaser/concepts/tilemaps
- LDtk — site et documentation : https://ldtk.io/
- LDtk — présentation et licence MIT : https://deepnight.itch.io/ldtk
- Ogmo Editor 3 : https://ogmo-editor-3.github.io/

### Références internes au dépôt
- `packages/campus/README.md` — état du module campus et graphismes provisoires.
- `packages/campus/src/world/placeholderMap.ts` — carte provisoire générée par code.
- PR #200 — prototype 2.5D, périmètre et choix provisoire de vue orthogonale : https://github.com/epiverse-epitech/epiverse/pull/200

---

**Conclusion :** Tiled Map Editor est le choix recommandé pour EpiVerse à ce stade. Il est gratuit, open source, utilisable sur macOS et surtout compatible avec le besoin de conserver la possibilité d'une carte orthogonale ou isométrique, tout en fournissant un export JSON exploitable par Phaser 4. L'adoption sera confirmée après une preuve de concept et l'arbitrage de l'orientation de la carte.
