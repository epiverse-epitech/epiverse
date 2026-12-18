// Description d'un lieu du campus (une carte) : plan en tuiles, objets, décor peint, portes.
// Les cartes elles-mêmes sont dans src/world/<campus>/ ; src/world/World.ts les construit dans
// une scène Phaser.
import type { Direction } from '../avatar/layout';

/** Côté d'une tuile, en pixels du monde. Un pixel du monde = un pixel des dessins (avatar compris). */
export const TILE = 16;

/**
 * Sols : chacun vient d'un jeu de tuiles de l'atlas du lieu (meta.tilesets), qui le raccorde à un
 * autre sol (moquette ↔ chêne, béton ↔ chêne, dalles ↔ herbe, asphalte ↔ dalles).
 */
export type Terrain = 'moquette' | 'chene' | 'beton' | 'dalles' | 'herbe' | 'asphalte';

/** Murs : la face est peinte de cette couleur ; le dessus des murs est commun à tous. */
export type WallMaterial = 'blanc' | 'marine' | 'facade';

/** Une case du plan : un sol (praticable ou non) ou un mur. */
export interface CellKind {
  terrain?: Terrain;
  wall?: WallMaterial;
  /** Sol où l'on ne marche pas (pelouse). Les murs le sont toujours. */
  blocked?: boolean;
  /**
   * Embrasure de porte : case de sol (sol de base de la carte) creusée dans le bas d'un mur. Le mur
   * au-dessus garde la même hauteur que ses voisins : la porte se dessine au fond de l'embrasure.
   */
  recess?: boolean;
}

/**
 * Légende des plans, commune à toutes les cartes. Un mur vu du sud montre sa face sur
 * `wallHeight` rangées au-dessus du sol, puis son dessus ; les autres murs ne montrent que leur dessus.
 */
export const LEGEND: Readonly<Record<string, CellKind>> = {
  m: { terrain: 'moquette' },
  c: { terrain: 'chene' },
  b: { terrain: 'beton' },
  d: { terrain: 'dalles' },
  h: { terrain: 'herbe', blocked: true },
  a: { terrain: 'asphalte' },
  ':': { recess: true },
  W: { wall: 'blanc' },
  N: { wall: 'marine' },
  F: { wall: 'facade' },
};

/** Rectangle en tuiles : colonne, rangée, largeur, hauteur. */
export type TileRect = readonly [x: number, y: number, width: number, height: number];

export interface Point {
  x: number;
  y: number;
}

/** Objet posé au sol, trié avec l'avatar selon la hauteur de son pied (rangée de sièges, plante…). */
export interface Prop {
  /** Nom de l'objet dans l'atlas du lieu (image « objet/<nom> »). */
  object: string;
  /** Pied de l'objet (milieu du bas de sa partie visible), en pixels du monde. */
  x: number;
  y: number;
  /** Cases qu'il rend infranchissables. */
  solid?: TileRect;
  flipX?: boolean;
  /** Ombre au sol : demi-largeur en pixels (0 : pas d'ombre). Par défaut, d'après la largeur de l'objet. */
  shadow?: number;
}

/**
 * Pinceau du décor peint : dessine dans l'image de fond de la carte (sol et murs), sous l'avatar
 * et les objets. Coordonnées en pixels du monde ; couleurs CSS (#rrggbb).
 */
export interface Painter {
  /** Objet de l'atlas, pied (milieu du bas) en (x, y). Renvoie son rectangle. */
  object(name: string, x: number, y: number): { x: number; y: number; width: number; height: number };
  rect(x: number, y: number, width: number, height: number, color: string): void;
  /** Contour d'un rectangle, à l'intérieur de celui-ci. */
  outline(x: number, y: number, width: number, height: number, color: string, thickness?: number): void;
  /** Ellipse pleine en pixels francs (sans anticrénelage). */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void;
  /** Texte en police pixel 5 × 7 (majuscules, chiffres). y : haut des lettres. Renvoie sa largeur. */
  text(text: string, x: number, y: number, color: string, options?: { scale?: number; align?: 'left' | 'center' | 'right' }): number;
}

/**
 * Porte : la franchir (avatar dans `area`) mène à une autre carte (`to`) ou prévient l'app (`place`,
 * transmis par ENTER_BUILDING). Toucher la porte (`tap`, ou à défaut `area`) y conduit l'avatar.
 */
export interface Door {
  id: string;
  /** Cases praticables qui déclenchent la porte quand l'avatar y entre. */
  area: TileRect;
  to?: { map: string; spawn: string };
  place?: string;
  tap?: TileRect;
}

/** Endroit à toucher (comptoir d'accueil…) : l'avatar va au point `stand`, puis l'app est prévenue. */
export interface Spot {
  id: string;
  place: string;
  tap: TileRect;
  stand: Point;
}

/** Point d'arrivée sur une carte, en pixels du monde (position des pieds). */
export interface Spawn extends Point {
  direction: Direction;
}

export interface MapDefinition {
  id: string;
  /** Nom affiché (debug, plus tard l'interface). */
  name: string;
  /** Atlas du lieu (src/assets/environment/<place>.png + .json). */
  place: string;
  /** Plan : une chaîne par rangée de tuiles, un caractère par case (voir LEGEND). */
  plan: readonly string[];
  /** Hauteur de la face des murs vus du sud, en tuiles. */
  wallHeight: number;
  /** Sol supposé sous les murs, pour raccorder les tuiles du bord. */
  baseTerrain: Terrain;
  props: readonly Prop[];
  /** Autres cases infranchissables (éléments peints dans le décor : bornes…). */
  solids?: readonly TileRect[];
  /** Décor peint dans l'image de fond, après le sol et les murs. */
  paint?: (painter: Painter) => void;
  doors: readonly Door[];
  spots: readonly Spot[];
  spawns: Readonly<Record<string, Spawn>>;
}

/** Une case en tuiles → pixels du monde. */
export function t(tiles: number): number {
  return tiles * TILE;
}
