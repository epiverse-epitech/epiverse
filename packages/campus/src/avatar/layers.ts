/**
 * Calques de l'avatar, dans l'ordre d'affichage : le premier est dessiné tout en dessous.
 * Le modèle actuel n'a que la silhouette ; les vêtements (emplacement « top » de paperdoll.json)
 * s'ajouteront ici quand leurs images seront exportées (le script en fait déjà des atlas).
 */
export const LAYERS = ['body'] as const;
export type LayerId = (typeof LAYERS)[number];

/**
 * Apparence d'un avatar : une variante par calque. Le dessin est en couleurs : il n'est plus
 * recoloré par teinte.
 * Version de travail ; le format JSON sauvegardé (identifiants, version) viendra à l'étape 4.
 */
export interface AvatarLook {
  parts: Record<LayerId, string>;
}

export const DEFAULT_LOOK: AvatarLook = {
  parts: { body: 'base' },
};

/** Entité de l'avatar dans le registre de textures (dossier resources/textures/entity/player). */
export const AVATAR_ENTITY = 'player';

/** Nom de la texture d'une variante dans le registre (src/assets/TextureLoader.ts), ex. player_body_base. */
export function textureName(layer: LayerId, variant: string): string {
  return `${AVATAR_ENTITY}_${layer}_${variant}`;
}
