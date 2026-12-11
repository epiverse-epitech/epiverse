// Déplacements sur une carte : où l'avatar peut se tenir, glissement le long des obstacles, et
// chemin le plus court (A* sur les cases, puis raccourci en ligne droite quand rien ne gêne).
import type { Grid } from './grid';
import { TILE, type Point } from './types';

/**
 * Boîte des pieds de l'avatar autour du point (x, y) de ses pieds : elle doit rester sur des cases
 * libres. Plus étroite qu'une case (12 px), elle passe dans un couloir d'une case de large.
 */
const FOOT_HALF_WIDTH = 6;
const FOOT_HEIGHT = 5;
/** Pas de vérification le long d'un segment, en pixels. */
const SAMPLE_STEP = 2;

export class Navigation {
  readonly columns: number;
  readonly rows: number;
  private readonly blocked: Uint8Array;

  constructor(grid: Grid) {
    this.columns = grid.columns;
    this.rows = grid.rows;
    this.blocked = grid.blocked;
  }

  isFreeCell(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.columns && cy < this.rows && this.blocked[cy * this.columns + cx] === 0;
  }

  /** L'avatar peut-il se tenir les pieds en (x, y) ? */
  canStand(x: number, y: number): boolean {
    const x0 = Math.floor((x - FOOT_HALF_WIDTH) / TILE);
    const x1 = Math.floor((x + FOOT_HALF_WIDTH - 1) / TILE);
    const y0 = Math.floor((y - FOOT_HEIGHT) / TILE);
    const y1 = Math.floor((y - 1) / TILE);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) if (!this.isFreeCell(cx, cy)) return false;
    }
    return true;
  }

  /** Avance de (dx, dy) ; contre un obstacle, glisse le long de lui sur l'axe encore libre. */
  move(from: Point, dx: number, dy: number): Point {
    if (this.canStand(from.x + dx, from.y + dy)) return { x: from.x + dx, y: from.y + dy };
    if (dx !== 0 && this.canStand(from.x + dx, from.y)) return { x: from.x + dx, y: from.y };
    if (dy !== 0 && this.canStand(from.x, from.y + dy)) return { x: from.x, y: from.y + dy };
    return from;
  }

  /**
   * Chemin de `from` à `to` : liste de points à rejoindre l'un après l'autre (sans le départ).
   * Si `to` est dans un obstacle, le chemin s'arrête à la case libre la plus proche.
   * null si rien n'est atteignable.
   */
  findPath(from: Point, to: Point): Point[] | null {
    const start = this.nearestFree(cellOf(from));
    const exact = this.canStand(to.x, to.y);
    const goal = exact ? cellOf(to) : this.nearestFree(cellOf(to));
    if (!start || !goal) return null;
    const cells = this.aStar(start, goal);
    if (!cells) return null;
    const points = [from, ...cells.slice(1).map(standPoint)];
    // Dernier point : la destination exacte si l'on peut s'y tenir, sinon le milieu de la case libre
    if (cells.length === 1) points.push(exact ? to : standPoint(goal));
    else if (exact) points[points.length - 1] = to;
    return this.smooth(points);
  }

  /** La case libre la plus proche (en largeur d'abord), où l'avatar tient debout. */
  nearestFree(cell: Point): Point | null {
    const start = { x: clamp(cell.x, 0, this.columns - 1), y: clamp(cell.y, 0, this.rows - 1) };
    const seen = new Uint8Array(this.columns * this.rows);
    const queue: Point[] = [start];
    seen[start.y * this.columns + start.x] = 1;
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i] as Point;
      const p = standPoint(c);
      if (this.isFreeCell(c.x, c.y) && this.canStand(p.x, p.y)) return c;
      for (const [dx, dy] of NEIGHBOURS_4) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        if (nx < 0 || ny < 0 || nx >= this.columns || ny >= this.rows || seen[ny * this.columns + nx]) continue;
        seen[ny * this.columns + nx] = 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  /** A* sur les cases, 8 directions ; une diagonale ne coupe pas le coin d'un obstacle. */
  private aStar(start: Point, goal: Point): Point[] | null {
    const n = this.columns * this.rows;
    const index = (c: Point): number => c.y * this.columns + c.x;
    const g = new Float64Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const open = new MinHeap();
    g[index(start)] = 0;
    open.push(index(start), octile(start, goal));

    while (open.size > 0) {
      const current = open.pop();
      if (closed[current]) continue;
      closed[current] = 1;
      const cx = current % this.columns;
      const cy = (current - cx) / this.columns;
      if (cx === goal.x && cy === goal.y) {
        const path: Point[] = [];
        for (let i = current; i >= 0; i = came[i] ?? -1) path.push({ x: i % this.columns, y: Math.floor(i / this.columns) });
        return path.reverse();
      }
      for (const [dx, dy] of NEIGHBOURS_8) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.isFreeCell(nx, ny)) continue;
        if (dx !== 0 && dy !== 0 && (!this.isFreeCell(cx + dx, cy) || !this.isFreeCell(cx, cy + dy))) continue;
        const next = ny * this.columns + nx;
        if (closed[next]) continue;
        const cost = (g[current] ?? Infinity) + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
        if (cost >= (g[next] ?? Infinity)) continue;
        g[next] = cost;
        came[next] = current;
        open.push(next, cost + octile({ x: nx, y: ny }, goal));
      }
    }
    return null;
  }

  /** Raccourcit le chemin : depuis chaque point, on file droit vers le plus lointain visible. */
  private smooth(points: Point[]): Point[] {
    const result: Point[] = [];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      while (j > i + 1 && !this.clearLine(points[i] as Point, points[j] as Point)) j--;
      result.push(points[j] as Point);
      i = j;
    }
    return result;
  }

  /** L'avatar peut-il aller en ligne droite de a à b ? */
  private clearLine(a: Point, b: Point): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / SAMPLE_STEP);
    for (let k = 1; k <= steps; k++) {
      if (!this.canStand(a.x + ((b.x - a.x) * k) / steps, a.y + ((b.y - a.y) * k) / steps)) return false;
    }
    return true;
  }
}

/** Case qui contient les pieds. */
function cellOf(p: Point): Point {
  return { x: Math.floor(p.x / TILE), y: Math.floor((p.y - 1) / TILE) };
}

/** Où poser les pieds pour se tenir au milieu d'une case (la boîte des pieds y tient entière). */
function standPoint(cell: Point): Point {
  return { x: cell.x * TILE + TILE / 2, y: cell.y * TILE + TILE - 4 };
}

function octile(a: Point, b: Point): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

const NEIGHBOURS_4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const NEIGHBOURS_8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** File de priorité minimale (tas binaire) : indices de cases, par coût estimé. */
class MinHeap {
  private readonly items: number[] = [];
  private readonly costs: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, cost: number): void {
    this.items.push(item);
    this.costs.push(cost);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((this.costs[parent] ?? 0) <= cost) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.items[0] ?? -1;
    const lastItem = this.items.pop() ?? -1;
    const lastCost = this.costs.pop() ?? 0;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.costs[0] = lastCost;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let smallest = i;
        if (l < this.items.length && (this.costs[l] ?? 0) < (this.costs[smallest] ?? 0)) smallest = l;
        if (r < this.items.length && (this.costs[r] ?? 0) < (this.costs[smallest] ?? 0)) smallest = r;
        if (smallest === i) break;
        this.swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b] as number, this.items[a] as number];
    [this.costs[a], this.costs[b]] = [this.costs[b] as number, this.costs[a] as number];
  }
}
