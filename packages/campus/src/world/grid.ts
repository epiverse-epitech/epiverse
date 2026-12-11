// Lecture du plan d'une carte : sol, murs et cases infranchissables, case par case.
import { LEGEND, type MapDefinition, type Terrain, type TileRect, type WallMaterial } from './types';

export interface Grid {
  columns: number;
  rows: number;
  /** Sol de chaque case (index y × columns + x). Sous un mur : le sol de base de la carte. */
  terrain: readonly Terrain[];
  /** Mur de chaque case, ou null. */
  wall: readonly (WallMaterial | null)[];
  /** 1 : case infranchissable (mur, pelouse, objet). */
  blocked: Uint8Array;
  /** 1 : embrasure de porte (sol creusé dans le bas d'un mur). */
  recess: Uint8Array;
}

/** Lit le plan ; erreur explicite si une rangée n'a pas la bonne longueur ou si un caractère est inconnu. */
export function parsePlan(def: MapDefinition): Grid {
  const rows = def.plan.length;
  const columns = def.plan[0]?.length ?? 0;
  if (rows === 0 || columns === 0) throw new Error(`[carte ${def.id}] plan vide`);
  const terrain: Terrain[] = [];
  const wall: (WallMaterial | null)[] = [];
  const blocked = new Uint8Array(rows * columns);
  const recess = new Uint8Array(rows * columns);
  def.plan.forEach((line, y) => {
    if (line.length !== columns) throw new Error(`[carte ${def.id}] rangée ${y} : ${line.length} cases au lieu de ${columns}`);
    [...line].forEach((char, x) => {
      const kind = LEGEND[char];
      if (!kind) throw new Error(`[carte ${def.id}] case (${x}, ${y}) : caractère « ${char} » absent de la légende`);
      terrain.push(kind.terrain ?? def.baseTerrain);
      wall.push(kind.wall ?? null);
      if (kind.wall || kind.blocked) blocked[y * columns + x] = 1;
      if (kind.recess) recess[y * columns + x] = 1;
    });
  });
  return { columns, rows, terrain, wall, blocked, recess };
}

/** Rend infranchissables les cases d'un rectangle (en restant dans la carte). */
export function block(grid: Grid, [x, y, width, height]: TileRect): void {
  for (let row = Math.max(0, y); row < Math.min(grid.rows, y + height); row++) {
    for (let col = Math.max(0, x); col < Math.min(grid.columns, x + width); col++) grid.blocked[row * grid.columns + col] = 1;
  }
}

export function wallAt(grid: Grid, x: number, y: number): WallMaterial | null {
  if (x < 0 || y < 0 || x >= grid.columns || y >= grid.rows) return null;
  return grid.wall[y * grid.columns + x] ?? null;
}

/**
 * Comment se voit un mur, vu de dessus en 3/4 : renvoie le numéro de sa rangée de face en partant
 * du bas (1 = au ras du sol), ou 0 si l'on n'en voit que le dessus. On voit la face d'un mur
 * quand une case de sol se trouve juste en dessous de lui, à moins de `wallHeight` cases. Une
 * embrasure de porte compte comme du mur : le haut du mur reste aligné sur ses voisins.
 */
export function faceRow(grid: Grid, wallHeight: number, x: number, y: number): number {
  let below = y;
  while (below < grid.rows && (wallAt(grid, x, below) || grid.recess[below * grid.columns + x])) below++;
  const depth = below - y; // cases de mur depuis celle-ci jusqu'au bas de la colonne de mur
  const floorBelow = below < grid.rows; // sinon, le mur descend jusqu'au bord de la carte
  return floorBelow && depth <= wallHeight ? depth : 0;
}
