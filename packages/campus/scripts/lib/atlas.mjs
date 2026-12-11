// Rangement d'images dans un atlas Phaser (format « JSON hash »), partagé par les scripts de graphismes.
import { opaqueBox } from './png.mjs';

/** Marge entre deux images de l'atlas, pour qu'aucun pixel voisin ne déborde à l'affichage. */
export const PADDING = 2;
export const MAX_SIZE = 4096;

/**
 * Une image rognée à sa partie visible, avec son point d'ancrage (en pixels de la toile).
 * box : partie de l'image à copier ; par défaut, sa partie visible.
 */
export function frame(id, image, anchorX, anchorY, box = opaqueBox(image) ?? { x: 0, y: 0, w: 1, h: 1 }) {
  return { id, image, box, anchor: { x: anchorX / image.width, y: anchorY / image.height } };
}

/**
 * Rangement en étagères : images triées par hauteur, posées de gauche à droite, nouvelle
 * étagère quand la ligne est pleine. On essaie des largeurs croissantes (puissances de 2) et on
 * garde la première où l'atlas est à peu près carré. Tri stable : même entrée, même atlas.
 */
export function pack(frames) {
  const sorted = [...frames].sort((a, b) => b.box.h - a.box.h || a.id.localeCompare(b.id));
  for (let width = 64; width <= MAX_SIZE; width *= 2) {
    const placed = [];
    let x = PADDING, y = PADDING, shelf = 0, fits = true;
    for (const f of sorted) {
      if (f.box.w + 2 * PADDING > width) { fits = false; break; }
      if (x + f.box.w + PADDING > width) { x = PADDING; y += shelf + PADDING; shelf = 0; }
      placed.push({ ...f, x, y });
      x += f.box.w + PADDING;
      shelf = Math.max(shelf, f.box.h);
    }
    const height = y + shelf + PADDING;
    if (fits && height <= width) return { width, height, placed };
  }
  throw new Error(`les images ne tiennent pas dans ${MAX_SIZE}×${MAX_SIZE}`);
}

export function compose(width, height, placed) {
  const data = Buffer.alloc(width * height * 4);
  for (const { image, box, x, y } of placed) {
    for (let row = 0; row < box.h; row++) {
      const from = ((box.y + row) * image.width + box.x) * 4;
      image.data.copy(data, ((y + row) * width + x) * 4, from, from + box.w * 4);
    }
  }
  return { width, height, data };
}

/** Format « JSON hash » de Phaser (scene.load.atlas), avec rognage et point d'ancrage. */
export function atlasJson(app, image, width, height, placed, extra) {
  const frames = {};
  for (const f of [...placed].sort((a, b) => a.id.localeCompare(b.id))) {
    frames[f.id] = {
      frame: { x: f.x, y: f.y, w: f.box.w, h: f.box.h },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: f.box.x, y: f.box.y, w: f.box.w, h: f.box.h },
      sourceSize: { w: f.image.width, h: f.image.height },
      pivot: { x: round(f.anchor.x), y: round(f.anchor.y) },
    };
  }
  return { frames, meta: { app, image, format: 'RGBA8888', size: { w: width, h: height }, scale: '1', ...extra } };
}

export function round(n) {
  return Math.round(n * 1e6) / 1e6;
}
