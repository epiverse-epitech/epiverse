import Phaser from 'phaser';
import type { TextureEntry } from '../assets/TextureLoader';
import { DIRECTIONS, WALK_FRAME_RATE, type Direction } from './layout';
import { textureName, type LayerId } from './layers';

export type AvatarState = 'idle' | 'walk';

export function animationKey(layer: LayerId, variant: string, state: AvatarState, direction: Direction): string {
  return `${textureName(layer, variant)}-${state}-${direction}`;
}

/**
 * Crée les animations d'une texture de l'avatar (repos et marche, une par direction), à partir des
 * noms d'images de son atlas : « idle/down » pour le repos, « walk/down/00 », « walk/down/01 »…
 * pour la marche. Chaque image porte son point d'ancrage : Phaser le pose sous les pieds.
 * Les animations sont rangées dans le gestionnaire du jeu (this.anims), partagé par toutes les
 * scènes : on ne les crée qu'une fois, d'où le test exists().
 */
export function createAvatarAnimations(
  anims: Phaser.Animations.AnimationManager,
  texture: TextureEntry & { layer: LayerId },
): void {
  const { key, frames, layer, variant } = texture;

  for (const direction of DIRECTIONS) {
    const idleKey = animationKey(layer, variant, 'idle', direction);
    if (!anims.exists(idleKey)) {
      const idle = `idle/${direction}`;
      if (!frames.includes(idle)) throw new Error(`${key} : image « ${idle} » absente de l'atlas`);
      anims.create({ key: idleKey, frames: [{ key, frame: idle }] });
    }

    const walkKey = animationKey(layer, variant, 'walk', direction);
    if (!anims.exists(walkKey)) {
      // Les numéros ont 2 chiffres : l'ordre alphabétique est l'ordre des images
      const walk = frames.filter((name) => name.startsWith(`walk/${direction}/`)).sort();
      if (walk.length === 0) throw new Error(`${key} : aucune image « walk/${direction}/… » dans l'atlas`);
      anims.create({
        key: walkKey,
        frames: walk.map((frame) => ({ key, frame })),
        frameRate: WALK_FRAME_RATE,
        repeat: -1, // -1 = en boucle
      });
    }
  }
}
