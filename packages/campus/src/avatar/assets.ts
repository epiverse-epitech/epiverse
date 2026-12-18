// Textures de l'avatar, prises dans le registre (src/assets/TextureLoader.ts) : tous les atlas de
// l'entité « player » dont le calque est connu du module (voir LAYERS).
import Phaser from 'phaser';
import { TextureLoader, type TextureEntry } from '../assets/TextureLoader';
import { AVATAR_ENTITY, LAYERS, type LayerId } from './layers';

type AvatarTexture = TextureEntry & { layer: LayerId };

/**
 * Le script peut produire des atlas pour un calque pas encore géré (un emplacement de vêtement) :
 * ils sont ignorés tant que layers.ts ne le déclare pas.
 */
function avatarTextures(): AvatarTexture[] {
  return TextureLoader.ofEntity(AVATAR_ENTITY).filter((entry): entry is AvatarTexture =>
    (LAYERS as readonly string[]).includes(entry.layer),
  );
}

/** À appeler dans preload() : déclare les atlas de toutes les variantes de l'avatar. */
export function preloadAvatarSheets(scene: Phaser.Scene): void {
  TextureLoader.preload(scene, avatarTextures());
}

