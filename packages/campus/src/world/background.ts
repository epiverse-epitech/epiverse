// Image de fond d'une carte, dessinée une fois dans un canvas : sol (tuiles Wang raccordées), murs
// vus en 3/4 (face des murs nord, dessus des autres), ombres au sol, puis décor peint de la carte.
// Tout ce qui est plat ou collé aux murs y est ; ce qui se trie avec l'avatar est un objet à part.
import type Phaser from 'phaser';
import type { Environment, TilesetInfo } from './environment';
import { faceRow, wallAt, type Grid } from './grid';
import { drawText, textWidth } from './pixelFont';
import { TILE, type MapDefinition, type Painter, type Terrain, type WallMaterial } from './types';

/** Couleurs des faces de murs : fond, ombre sous le dessus du mur, plinthe (ou soubassement). */
const FACES: Record<WallMaterial, { base: string; shadow: string; foot: string; footLight: string; footHeight: number }> = {
  blanc: { base: '#e8e4da', shadow: '#cbc6b9', foot: '#a39e92', footLight: '#bdb8ac', footHeight: 3 },
  marine: { base: '#22335c', shadow: '#18264a', foot: '#111a33', footLight: '#2c406f', footHeight: 3 },
  // Façade : enduit blanc sur un soubassement de pierre grise
  facade: { base: '#ecebe5', shadow: '#ecebe5', foot: '#9b9993', footLight: '#b8b6af', footHeight: TILE },
};
/** Dessus des murs, et son liseré clair du côté où il tombe. */
const CAP = '#2b303c';
const CAP_RIM = '#4d5466';

export function paintBackground(
  scene: Phaser.Scene,
  def: MapDefinition,
  grid: Grid,
  env: Environment,
  extra: (painter: Painter) => void,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = grid.columns * TILE;
  canvas.height = grid.rows * TILE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('[carte] canvas 2D indisponible');
  ctx.imageSmoothingEnabled = false;

  const texture = scene.textures.get(env.key);
  const source = texture.getSourceImage() as CanvasImageSource;
  const drawFrame = (name: string, x: number, y: number): void => {
    const frame = texture.get(name);
    ctx.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, x, y, frame.cutWidth, frame.cutHeight);
  };
  const frameSize = (name: string): { width: number; height: number } => {
    const frame = texture.get(name);
    return { width: frame.cutWidth, height: frame.cutHeight };
  };

  drawFloor(grid, env.tilesets, drawFrame);
  drawWalls(ctx, grid, def.wallHeight);
  const painter = createPainter(ctx, drawFrame, frameSize);
  extra(painter);
  def.paint?.(painter);
  return canvas;
}

/**
 * Sol en « double grille » : chaque tuile est centrée sur un coin de case, et ses quatre coins
 * prennent le sol des quatre cases qui se touchent là. La limite entre deux sols tombe ainsi au
 * bord des cases du plan, et la tuile Wang correspondante dessine la transition.
 */
function drawFloor(grid: Grid, tilesets: readonly TilesetInfo[], drawFrame: (name: string, x: number, y: number) => unknown): void {
  const terrainAt = (x: number, y: number): Terrain => {
    const cx = Math.min(Math.max(x, 0), grid.columns - 1);
    const cy = Math.min(Math.max(y, 0), grid.rows - 1);
    return grid.terrain[cy * grid.columns + cx] as Terrain;
  };
  const half = TILE / 2;
  for (let j = 0; j <= grid.rows; j++) {
    for (let i = 0; i <= grid.columns; i++) {
      const corners = [terrainAt(i - 1, j - 1), terrainAt(i, j - 1), terrainAt(i - 1, j), terrainAt(i, j)] as const;
      const name = floorTile(tilesets, corners);
      if (name) drawFrame(name, i * TILE - half, j * TILE - half);
    }
  }
}

/** Image de la tuile dont les coins (NO, NE, SO, SE) ont ces sols, ou null si aucun jeu ne les raccorde. */
function floorTile(tilesets: readonly TilesetInfo[], corners: readonly Terrain[]): string | null {
  const distinct = [...new Set(corners)];
  if (distinct.length === 2) {
    const set = tilesets.find((s) => distinct.includes(s.lower) && distinct.includes(s.upper));
    if (set) {
      const code = corners.map((c) => (c === set.lower ? 'B' : 'H')).join('');
      const index = set.corners.indexOf(code);
      if (index >= 0) return `sol/${set.name}/${index}`;
    }
  }
  // Un seul sol (ou trois, que rien ne raccorde) : tuile pleine du sol le plus présent
  const counts = new Map<Terrain, number>();
  for (const c of corners) counts.set(c, (counts.get(c) ?? 0) + 1);
  const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const set of tilesets) {
    const code = main === set.lower ? 'BBBB' : main === set.upper ? 'HHHH' : null;
    const index = code ? set.corners.indexOf(code) : -1;
    if (index >= 0) return `sol/${set.name}/${index}`;
  }
  return null;
}

function drawWalls(ctx: CanvasRenderingContext2D, grid: Grid, wallHeight: number): void {
  const isCap = (x: number, y: number): boolean => wallAt(grid, x, y) !== null && faceRow(grid, wallHeight, x, y) === 0;
  const isFace = (x: number, y: number): boolean => wallAt(grid, x, y) !== null && faceRow(grid, wallHeight, x, y) > 0;
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < grid.columns && y < grid.rows;

  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.columns; x++) {
      const px = x * TILE;
      const py = y * TILE;
      const material = wallAt(grid, x, y);
      if (!material) {
        // Sol : ombre portée par la face du mur au-dessus, et par les tableaux d'une embrasure de porte
        if (isFace(x, y - 1)) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
          ctx.fillRect(px, py, TILE, 3);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
          ctx.fillRect(px, py + 3, TILE, 2);
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        if (isFace(x - 1, y)) ctx.fillRect(px, py, 2, TILE);
        if (isFace(x + 1, y)) ctx.fillRect(px + TILE - 2, py, 2, TILE);
        continue;
      }
      const row = faceRow(grid, wallHeight, x, y);
      if (row === 0) {
        // Dessus du mur, liseré clair sur les bords qui ne touchent pas un autre dessus de mur
        ctx.fillStyle = CAP;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = CAP_RIM;
        if (inside(x, y - 1) && !isCap(x, y - 1)) ctx.fillRect(px, py, TILE, 1);
        if (inside(x, y + 1) && !isCap(x, y + 1)) ctx.fillRect(px, py + TILE - 1, TILE, 1);
        if (inside(x - 1, y) && !isCap(x - 1, y)) ctx.fillRect(px, py, 1, TILE);
        if (inside(x + 1, y) && !isCap(x + 1, y)) ctx.fillRect(px + TILE - 1, py, 1, TILE);
        continue;
      }
      const face = FACES[material];
      ctx.fillStyle = face.base;
      ctx.fillRect(px, py, TILE, TILE);
      // Rangée du haut de la face : ombre sous le dessus du mur
      if (isCap(x, y - 1)) {
        ctx.fillStyle = face.shadow;
        ctx.fillRect(px, py, TILE, 2);
      }
      // Rangée du bas : plinthe (ou soubassement de pierre de la façade)
      if (row === 1) {
        ctx.fillStyle = face.foot;
        ctx.fillRect(px, py + TILE - face.footHeight, TILE, face.footHeight);
        ctx.fillStyle = face.footLight;
        ctx.fillRect(px, py + TILE - face.footHeight, TILE, 1);
        if (material === 'facade' && x % 2 === 0) {
          ctx.fillStyle = '#86847e'; // joints entre les blocs de pierre
          ctx.fillRect(px, py + 1, 1, TILE - 1);
        }
      }
    }
  }
}

function createPainter(
  ctx: CanvasRenderingContext2D,
  drawFrame: (name: string, x: number, y: number) => void,
  frameSize: (name: string) => { width: number; height: number },
): Painter {
  return {
    object(name, x, y) {
      const frame = frameSize(`objet/${name}`);
      const left = Math.round(x - frame.width / 2);
      const top = Math.round(y - frame.height);
      drawFrame(`objet/${name}`, left, top);
      return { x: left, y: top, width: frame.width, height: frame.height };
    },
    rect(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    },
    outline(x, y, width, height, color, thickness = 1) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, thickness);
      ctx.fillRect(x, y + height - thickness, width, thickness);
      ctx.fillRect(x, y, thickness, height);
      ctx.fillRect(x + width - thickness, y, thickness, height);
    },
    ellipse(cx, cy, rx, ry, color) {
      ctx.fillStyle = color;
      for (let dy = -ry; dy <= ry; dy++) {
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
        if (half > 0) ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
      }
    },
    text(text, x, y, color, options = {}) {
      const scale = options.scale ?? 1;
      const width = textWidth(text, scale);
      const left = options.align === 'left' ? x : options.align === 'right' ? x - width : x - Math.floor(width / 2);
      drawText(ctx, text, Math.round(left), Math.round(y), color, scale);
      return width;
    },
  };
}
