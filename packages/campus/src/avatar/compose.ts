// Tenue composée : le corps et les vêtements teintés, dessinés une fois dans une seule texture par
// apparence. L'avatar n'affiche ensuite qu'un sprite.
//
// Pourquoi : avec un sprite par calque, chaque calque est un quadrilatère à part, rogné
// différemment dans son atlas. Quand le centre d'un pixel de l'écran tombe pile sur la limite de
// deux pixels du dessin (position au demi-pixel, zoom ×0,5, échelle ×1,5…), chaque calque tranche
// à sa façon : des filets de peau apparaissent au bord des vêtements, plus fins qu'un pixel du
// dessin. Une seule texture ne peut pas se décaler par rapport à elle-même. En prime, un avatar
// coûte un ordre de dessin au lieu de quatre.
//
// Les textures sont partagées : deux avatars de même apparence utilisent la même. Un compteur
// libère la texture (et ses animations) quand plus aucun avatar ne la porte, par exemple à chaque
// changement de couleur dans la cabine d'essayage.
import Phaser from 'phaser';
import { createAvatarAnimations, removeAvatarAnimations } from './animations';
import { CLOTHING_LAYERS, LAYERS, colorValue, isClothing, textureName, type AvatarLook } from './layers';

/** Marge entre deux images de la texture, pour qu'aucun pixel voisin ne déborde à l'affichage. */
const PADDING = 2;
const MAX_WIDTH = 1024;

/** Nombre d'avatars qui portent chaque texture composée, par gestionnaire de textures (un par jeu). */
const users = new WeakMap<Phaser.Textures.TextureManager, Map<string, number>>();

/** Nom de la texture composée d'une apparence : mêmes variantes et mêmes couleurs, même nom. */
export function lookTexture(look: AvatarLook): string {
  const parts = LAYERS.map((layer) => look.parts[layer]).join('.');
  const colors = CLOTHING_LAYERS.map((layer) => colorValue(look.colors[layer]).toString(16).padStart(6, '0')).join('.');
  return `avatar_${parts}_${colors}`;
}

/** Texture composée de cette apparence (créée si besoin, avec ses animations), comptée comme utilisée. */
export function acquireLook(scene: Phaser.Scene, look: AvatarLook): string {
  const key = lookTexture(look);
  const counts = users.get(scene.textures) ?? new Map<string, number>();
  users.set(scene.textures, counts);
  if (!scene.textures.exists(key)) {
    const frames = composeLook(scene.textures, look, key);
    createAvatarAnimations(scene.anims, key, frames);
  }
  counts.set(key, (counts.get(key) ?? 0) + 1);
  return key;
}

/** Un avatar ne porte plus cette texture ; la dernière libération la supprime. */
export function releaseLook(game: Phaser.Game, key: string): void {
  const counts = users.get(game.textures);
  const count = counts?.get(key) ?? 0;
  if (count > 1) {
    counts?.set(key, count - 1);
    return;
  }
  counts?.delete(key);
  removeAvatarAnimations(game.anims, key);
  if (game.textures.exists(key)) game.textures.remove(key);
}

interface Layer {
  texture: Phaser.Textures.Texture;
  /** Couleur CSS du vêtement, multipliée avec son dessin blanc ; null pour le corps. */
  tint: string | null;
}

interface Placed {
  name: string;
  /** Boîte commune à tous les calques, dans la toile d'origine de l'image (avant rognage). */
  box: { x: number; y: number; w: number; h: number };
  /** Position dans la texture composée. */
  x: number;
  y: number;
}

/**
 * Dessine chaque image (repos et marche, 8 directions) : les calques empilés à 1:1, dans l'ordre
 * de LAYERS, aux positions entières de leur toile d'origine. Les images gardent le nom, la taille
 * de toile et le point d'ancrage de celles du corps. Renvoie les noms des images.
 */
function composeLook(textures: Phaser.Textures.TextureManager, look: AvatarLook, key: string): string[] {
  const layers: Layer[] = LAYERS.map((layer) => {
    const name = textureName(layer, look.parts[layer]);
    if (!textures.exists(name)) throw new Error(`[avatar] texture « ${name} » non chargée (variante inconnue ?)`);
    const color = isClothing(layer) ? colorValue(look.colors[layer]) : null;
    return { texture: textures.get(name), tint: color === null ? null : `#${color.toString(16).padStart(6, '0')}` };
  });
  const body = layers[0]!.texture;
  const names = body.getFrameNames();

  // Boîte commune de chaque image, puis rangement en étagères
  const placed: Placed[] = names.map((name) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const { texture } of layers) {
      const f = texture.get(name);
      if (f.name !== name) throw new Error(`[avatar] ${texture.key} : image « ${name} » absente`);
      x0 = Math.min(x0, f.x);
      y0 = Math.min(y0, f.y);
      x1 = Math.max(x1, f.x + f.cutWidth);
      y1 = Math.max(y1, f.y + f.cutHeight);
    }
    return { name, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, x: 0, y: 0 };
  });
  let x = PADDING, y = PADDING, shelf = 0, width = 0;
  for (const p of [...placed].sort((a, b) => b.box.h - a.box.h || a.name.localeCompare(b.name))) {
    if (x + p.box.w + PADDING > MAX_WIDTH) {
      x = PADDING;
      y += shelf + PADDING;
      shelf = 0;
    }
    p.x = x;
    p.y = y;
    x += p.box.w + PADDING;
    shelf = Math.max(shelf, p.box.h);
    width = Math.max(width, x);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = y + shelf + PADDING;
  const g = canvas.getContext('2d');
  // Calque teinté : le dessin blanc multiplié par la couleur, puis découpé à sa propre forme
  const scratch = document.createElement('canvas');
  const s = scratch.getContext('2d');
  if (!g || !s) throw new Error('[avatar] canvas 2D indisponible');
  g.imageSmoothingEnabled = false;
  s.imageSmoothingEnabled = false;

  for (const p of placed) {
    for (const { texture, tint } of layers) {
      const f = texture.get(p.name);
      const image = f.source.image as CanvasImageSource;
      const dx = p.x + f.x - p.box.x;
      const dy = p.y + f.y - p.box.y;
      if (!tint) {
        g.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, dx, dy, f.cutWidth, f.cutHeight);
        continue;
      }
      scratch.width = f.cutWidth; // remet aussi le canvas à zéro
      scratch.height = f.cutHeight;
      s.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      s.globalCompositeOperation = 'multiply';
      s.fillStyle = tint;
      s.fillRect(0, 0, f.cutWidth, f.cutHeight);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      g.drawImage(scratch, dx, dy);
    }
  }

  const texture = textures.addCanvas(key, canvas);
  if (!texture) throw new Error(`[avatar] texture « ${key} » non créée`);
  for (const p of placed) {
    const ref = body.get(p.name);
    const frame = texture.add(p.name, 0, p.x, p.y, p.box.w, p.box.h);
    if (!frame) throw new Error(`[avatar] image « ${p.name} » non créée`);
    frame.setTrim(ref.realWidth, ref.realHeight, p.box.x, p.box.y, p.box.w, p.box.h);
    // Ancrage sous les pieds, ramené au pixel entier (le JSON l'arrondit à 6 décimales)
    frame.customPivot = true;
    frame.pivotX = Math.round(ref.pivotX * ref.realWidth) / ref.realWidth;
    frame.pivotY = Math.round(ref.pivotY * ref.realHeight) / ref.realHeight;
  }
  return names;
}
