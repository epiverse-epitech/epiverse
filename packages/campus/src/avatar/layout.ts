// Mesures et directions de l'avatar. Les images viennent du registre de textures
// (src/assets/TextureLoader.ts) : chaque image y porte son point d'ancrage (sous les pieds), et
// chaque atlas donne la taille de la silhouette, mesurée par scripts/build-atlases.mjs.
import { TextureLoader } from '../assets/TextureLoader';
import { DEFAULT_LOOK, textureName } from './layers';

/**
 * Directions de l'avatar, dans le sens inverse des aiguilles d'une montre à partir du sud.
 * Cet ordre sert aux calculs d'angle. Les noms sont ceux des images des atlas (idle/down…).
 * Le schéma MongoDB (position.direction) n'en connaît que 4 (up, down, left, right) : à la
 * sauvegarde de la position, il faudra étendre l'énumération ou arrondir les diagonales.
 */
export const DIRECTIONS = ['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** Ordre pour faire tourner l'avatar sur lui-même : face, puis vers la gauche, dos, droite. */
export const TURN_AROUND: readonly Direction[] = ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'];
/** Durée de chaque direction quand l'avatar tourne sur lui-même : environ un cycle de marche. */
export const TURN_STEP_MS = 800;
/** Images par seconde de la marche. */
export const WALK_FRAME_RATE = 10;

/**
 * Échelle d'affichage du dessin dans le monde. À 1, un pixel du dessin = un pixel du monde, comme
 * les tuiles du campus (16 px ≈ 45 cm, src/world/types.ts) : l'avatar et le décor ont des pixels
 * de même taille. Au zoom de jeu (×2), un pixel du dessin couvre 2 × AVATAR_SCALE pixels de
 * l'écran : une valeur entière garde des pixels réguliers.
 */
export const AVATAR_SCALE = 1;

/** Silhouette de l'avatar dans le monde (en pixels du monde), mesurée par le script sur le dessin. */
const silhouette = TextureLoader.get(textureName('body', DEFAULT_LOOK.parts.body)).silhouette;
export const AVATAR_WIDTH = silhouette.width * AVATAR_SCALE;
export const AVATAR_HEIGHT = silhouette.height * AVATAR_SCALE;
/** Hauteur du milieu du corps au-dessus des pieds : c'est ce point que la caméra vise. */
export const BODY_CENTER = Math.round(AVATAR_HEIGHT / 2);
