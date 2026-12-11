// Catalogue de l'avatar : ce que l'utilisateur peut choisir. Il est exporté par le module, pour
// que n'importe quelle interface (dessinée dans Phaser ou faite en HTML / React par l'app) se
// construise à partir des mêmes données.
import { LAYERS, type AvatarLook, type LayerId } from './layers';

export interface PartOption {
  id: string;
  label: string;
}

export interface Preset {
  id: string;
  label: string;
  look: AvatarLook;
}

/**
 * Variantes de chaque calque. Le modèle actuel n'a qu'une silhouette : il n'y a rien à choisir
 * tant que les vêtements ne sont pas exportés (paperdoll.json annonce un t-shirt blanc).
 */
export const PART_OPTIONS: Record<LayerId, readonly PartOption[]> = {
  body: [{ id: 'base', label: 'Silhouette' }],
};

/** Modèles tout faits : le minimum demandé pour la V1.0 (« choisir son avatar »). */
export const PRESETS: readonly Preset[] = [
  {
    id: 'base',
    label: 'De base',
    look: { parts: { body: 'base' } },
  },
];

/** Copie indépendante d'une apparence (pour ne jamais modifier un modèle tout fait). */
export function copyLook(look: AvatarLook): AvatarLook {
  return { parts: { ...look.parts } };
}

export function sameLook(a: AvatarLook, b: AvatarLook): boolean {
  return LAYERS.every((layer) => a.parts[layer] === b.parts[layer]);
}
