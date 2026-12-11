// Catalogue de l'avatar : ce que l'utilisateur peut choisir. Il est exporté par le module, pour
// que n'importe quelle interface (dessinée dans Phaser ou faite en HTML / React par l'app) se
// construise à partir des mêmes données.
import { CLOTHING_LAYERS, DEFAULT_LOOK, LAYERS, type AvatarLook, type ClothingLayer, type LayerId } from './layers';

export interface PartOption {
  id: string;
  label: string;
}

export interface ColorOption {
  /** Valeur enregistrée dans l'apparence, « #rrggbb ». */
  color: string;
  label: string;
}

export interface Preset {
  id: string;
  label: string;
  look: AvatarLook;
}

/**
 * Variantes de chaque calque : une texture par variante (atlas player_<calque>_<variante>).
 * Les vêtements viennent de l'export d'équipement PixelLab (voir README).
 */
export const PART_OPTIONS: Record<LayerId, readonly PartOption[]> = {
  body: [{ id: 'base', label: 'Silhouette' }],
  bottoms: [{ id: 'pantalon', label: 'Pantalon' }],
  shoes: [{ id: 'baskets', label: 'Baskets' }],
  top: [
    { id: 'tshirt', label: 'T-shirt' },
    { id: 'sweat', label: 'Sweat à capuche' },
  ],
};

/**
 * Couleurs proposées pour chaque vêtement. Elles sont multipliées avec le dessin blanc : le
 * rendu est un peu plus sombre que la valeur, dans les ombres du dessin.
 */
export const COLOR_OPTIONS: readonly ColorOption[] = [
  { color: '#ffffff', label: 'Blanc' },
  { color: '#9aa0a8', label: 'Gris' },
  { color: '#34343a', label: 'Noir' },
  { color: '#d64045', label: 'Rouge' },
  { color: '#ee8a3a', label: 'Orange' },
  { color: '#f2c94c', label: 'Jaune' },
  { color: '#3fa66b', label: 'Vert' },
  { color: '#3d6fd1', label: 'Bleu' },
  { color: '#3b5b92', label: 'Jean' },
  { color: '#8a5cc2', label: 'Violet' },
  { color: '#ec8fb5', label: 'Rose' },
  { color: '#d9c4a0', label: 'Beige' },
];

/** Modèles tout faits : le minimum demandé pour la V1.0 (« choisir son avatar »). */
export const PRESETS: readonly Preset[] = [
  { id: 'decontracte', label: 'Décontracté', look: DEFAULT_LOOK },
  {
    id: 'sweat',
    label: 'Sweat',
    look: {
      parts: { body: 'base', bottoms: 'pantalon', shoes: 'baskets', top: 'sweat' },
      colors: { bottoms: '#34343a', shoes: '#ffffff', top: '#9aa0a8' },
    },
  },
  {
    id: 'ete',
    label: 'Été',
    look: {
      parts: { body: 'base', bottoms: 'pantalon', shoes: 'baskets', top: 'tshirt' },
      colors: { bottoms: '#d9c4a0', shoes: '#3d6fd1', top: '#f2c94c' },
    },
  },
];

/** Copie indépendante d'une apparence (pour ne jamais modifier un modèle tout fait). */
export function copyLook(look: AvatarLook): AvatarLook {
  return { parts: { ...look.parts }, colors: { ...look.colors } };
}

export function sameLook(a: AvatarLook, b: AvatarLook): boolean {
  return (
    LAYERS.every((layer) => a.parts[layer] === b.parts[layer]) &&
    CLOTHING_LAYERS.every((layer: ClothingLayer) => a.colors[layer].toLowerCase() === b.colors[layer].toLowerCase())
  );
}
