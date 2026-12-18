import Phaser from 'phaser';
import { DIRECTIONS, WALK_FRAME_RATE, type Direction } from './layout';

export type AvatarState = 'idle' | 'walk';

/** Clé d'une animation de l'avatar : texture de sa tenue (voir compose.ts), état, direction. */
export function animationKey(texture: string, state: AvatarState, direction: Direction): string {
  return `${texture}-${state}-${direction}`;
}

/**
 * Crée les animations d'une texture de l'avatar (repos et marche, une par direction), à partir des
 * noms de ses images : « idle/down » pour le repos, « walk/down/00 », « walk/down/01 »… pour la
 * marche. Chaque image porte son point d'ancrage : Phaser le pose sous les pieds.
 * Les animations sont rangées dans le gestionnaire du jeu (this.anims), partagé par toutes les
 * scènes : on ne les crée qu'une fois, d'où le test exists().
 */
export function createAvatarAnimations(anims: Phaser.Animations.AnimationManager, key: string, frames: readonly string[]): void {
  for (const direction of DIRECTIONS) {
    const idleKey = animationKey(key, 'idle', direction);
    if (!anims.exists(idleKey)) {
      const idle = `idle/${direction}`;
      if (!frames.includes(idle)) throw new Error(`${key} : image « ${idle} » absente`);
      anims.create({ key: idleKey, frames: [{ key, frame: idle }] });
    }

    const walkKey = animationKey(key, 'walk', direction);
    if (!anims.exists(walkKey)) {
      // Les numéros ont 2 chiffres : l'ordre alphabétique est l'ordre des images
      const walk = frames.filter((name) => name.startsWith(`walk/${direction}/`)).sort();
      if (walk.length === 0) throw new Error(`${key} : aucune image « walk/${direction}/… »`);
      anims.create({
        key: walkKey,
        frames: walk.map((frame) => ({ key, frame })),
        frameRate: WALK_FRAME_RATE,
        repeat: -1, // -1 = en boucle
      });
    }
  }
}

/** Supprime les animations créées par createAvatarAnimations pour cette texture. */
export function removeAvatarAnimations(anims: Phaser.Animations.AnimationManager, key: string): void {
  for (const direction of DIRECTIONS) {
    anims.remove(animationKey(key, 'idle', direction));
    anims.remove(animationKey(key, 'walk', direction));
  }
}
