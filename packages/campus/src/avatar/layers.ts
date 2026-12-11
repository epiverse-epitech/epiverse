/**
 * Calques de l'avatar, dans l'ordre d'affichage : le premier est dessiné tout en dessous.
 * body est la silhouette, dessinée en couleurs. Les autres sont les vêtements (emplacements
 * PixelLab), dans l'ordre d'empilement de l'export d'équipement (draw_order de outfit.json) :
 * bas, chaussures, haut. Ils sont dessinés en blanc et colorés au rendu (voir colors).
 */
export const LAYERS = ['body', 'bottoms', 'shoes', 'top'] as const;
export type LayerId = (typeof LAYERS)[number];

/** Calques colorables : les vêtements. */
export const CLOTHING_LAYERS = ['bottoms', 'shoes', 'top'] as const satisfies readonly LayerId[];
export type ClothingLayer = (typeof CLOTHING_LAYERS)[number];

/**
 * Apparence d'un avatar : une variante par calque, et une couleur par vêtement.
 * Le dessin d'un vêtement est blanc : sa couleur y est multipliée (teinte de Phaser), ce qui
 * garde les ombres du dessin. Un seul dessin donne donc toutes les couleurs.
 * Version de travail ; le format JSON sauvegardé (identifiants, version) viendra à l'étape 4.
 */
export interface AvatarLook {
  parts: Record<LayerId, string>;
  /** Couleur de chaque vêtement, « #rrggbb ». */
  colors: Record<ClothingLayer, string>;
}

export const DEFAULT_LOOK: AvatarLook = {
  parts: { body: 'base', bottoms: 'pantalon', shoes: 'baskets', top: 'tshirt' },
  colors: { bottoms: '#3b5b92', shoes: '#f4f4f4', top: '#d64045' },
};

/** Entité de l'avatar dans le registre de textures (dossier resources/textures/entity/player). */
export const AVATAR_ENTITY = 'player';

/** Nom de la texture d'une variante dans le registre (src/assets/TextureLoader.ts), ex. player_body_base. */
export function textureName(layer: LayerId, variant: string): string {
  return `${AVATAR_ENTITY}_${layer}_${variant}`;
}

export function isClothing(layer: LayerId): layer is ClothingLayer {
  return (CLOTHING_LAYERS as readonly LayerId[]).includes(layer);
}

/**
 * Couleur « #rrggbb » → nombre attendu par Phaser (0xrrggbb). Une valeur mal formée (l'apparence
 * vient de l'app) donne du blanc : le vêtement garde alors la couleur de son dessin.
 */
export function colorValue(color: string): number {
  return /^#[0-9a-f]{6}$/i.test(color) ? Number.parseInt(color.slice(1), 16) : 0xffffff;
}
