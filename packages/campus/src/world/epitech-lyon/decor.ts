// Outils communs aux cartes d'Epitech Lyon : construction des plans et éléments peints à la main
// (fenêtres de façade, écran, ascenseur…), trop simples pour être générés.
import { TILE, type Painter, type TileRect } from '../types';

/** Une rangée de plan à partir de segments [caractère, nombre de cases]. */
export function line(...segments: ReadonlyArray<readonly [string, number]>): string {
  return segments.map(([char, count]) => char.repeat(count)).join('');
}

/** `count` fois la même rangée. */
export function rows(count: number, row: string): string[] {
  return Array.from({ length: count }, () => row);
}

/** Cases sous un objet large de `width` px centré en x, sur la rangée `row`. */
export function under(x: number, width: number, row: number, height = 1): TileRect {
  const first = Math.floor((x - width / 2) / TILE);
  const last = Math.floor((x + width / 2 - 1) / TILE);
  return [first, row, last - first + 1, height];
}

/** Fenêtre vitrée vue de face : cadre gris, verre bleuté avec un reflet, appui clair. */
export function glassWindow(p: Painter, cx: number, top: number, width: number, height: number): void {
  const left = Math.round(cx - width / 2);
  p.rect(left, top, width, height, '#4a5263');
  p.rect(left + 2, top + 2, width - 4, height - 4, '#3d5d88');
  // Reflet en diagonale
  for (let i = 0; i < height - 4; i++) {
    const x = left + 2 + Math.round(((width - 4) * (height - 4 - i)) / (height - 4) * 0.6);
    p.rect(x, top + 2 + i, 3, 1, '#5f84b5');
  }
  // Meneau au milieu si la fenêtre est large
  if (width >= 40) p.rect(Math.round(cx) - 1, top + 2, 2, height - 4, '#4a5263');
  p.rect(left - 2, top + height, width + 4, 2, '#c9c8c2');
}

/** Fenêtre générée (arbres derrière la vitre), encadrée et posée sur un appui. */
export function framedObject(p: Painter, name: string, cx: number, bottom: number): void {
  const box = p.object(name, cx, bottom);
  p.outline(box.x - 2, box.y - 2, box.width + 4, box.height + 4, '#1c2230', 2);
  p.rect(box.x - 4, box.y + box.height + 2, box.width + 8, 3, '#c9ccd3');
}

/** Écran de projection : cadre noir, diapositive d'accueil. */
export function projectionScreen(p: Painter, cx: number, top: number, width: number, height: number): void {
  const left = Math.round(cx - width / 2);
  p.rect(left, top, width, height, '#0e1324');
  p.rect(left + 3, top + 3, width - 6, height - 6, '#f3f6fb');
  p.rect(left + 3, top + 3, width - 6, 12, '#2c5bc4');
  p.text('BIENVENUE', cx, top + 6, '#ffffff');
  p.text('EPIVERSE', cx, top + 26, '#1d2b4f', { scale: 2 });
  p.text('CAMPUS DE LYON', cx, top + 46, '#56607a');
  p.rect(cx - 30, top + height - 14, 60, 2, '#2c5bc4');
}

/** Ascenseur : encadrement, portes en acier brossé, étage affiché, boutons d'appel. */
export function lift(p: Painter, cx: number, bottom: number): void {
  const width = 40;
  const height = 66;
  const left = cx - width / 2;
  const top = bottom - height;
  p.rect(left, top, width, height, '#59606e');
  p.rect(left + 4, top + 4, width - 8, height - 4, '#b9c0ca');
  p.rect(cx - 1, top + 4, 2, height - 4, '#7d8593');
  p.rect(left + 6, top + 6, 1, height - 8, '#dfe4ea');
  p.rect(cx + 2, top + 6, 1, height - 8, '#dfe4ea');
  p.rect(cx - 10, top - 11, 20, 9, '#0d1224');
  p.text('0', cx, top - 10, '#ff5a4f');
  p.rect(left + width + 4, top + 28, 5, 11, '#59606e');
  p.rect(left + width + 5, top + 30, 3, 3, '#ffd166');
  p.rect(left + width + 5, top + 35, 3, 3, '#e8ecf2');
}

/** Disques des écoles du campus (couleurs seulement : pas de logos). */
export function schoolDiscs(p: Painter, cx: number, top: number): void {
  const colors = ['#2c5bc4', '#e63946', '#f4b400', '#f3f6fb'];
  colors.forEach((color, i) => {
    const cy = top + 8 + i * 20;
    p.ellipse(cx, cy, 8, 8, '#0e1324');
    p.ellipse(cx, cy, 7, 7, color);
  });
}
