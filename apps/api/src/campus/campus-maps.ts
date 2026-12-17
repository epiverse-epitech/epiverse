// Maps of the campus a player can join, as drawn in packages/campus
// (src/world/maps.ts): Epitech Lyon, parvis → hall → amphitheatre.
// Keep both lists in step until the maps come from MongoDB (world.maps).
export const CAMPUS_MAPS: ReadonlySet<string> = new Set([
  'parvis',
  'hall',
  'amphi',
]);

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
export type Direction = (typeof DIRECTIONS)[number];

// Positions are in tiles, decimals allowed, origin at the top left
// (docs/database/Plateforme_2D_MongoDB.md). No map is this large.
export const MAX_COORDINATE = 1000;

export type Position = { x: number; y: number; direction: Direction };

// Returns the position if the body holds a valid one, or null.
export function readPosition(body: unknown): Position | null {
  if (typeof body !== 'object' || body === null) return null;
  const { x, y, direction } = body as Record<string, unknown>;
  const valid = (n: unknown): n is number =>
    typeof n === 'number' &&
    Number.isFinite(n) &&
    n >= 0 &&
    n <= MAX_COORDINATE;
  if (!valid(x) || !valid(y)) return null;
  if (!DIRECTIONS.includes(direction as Direction)) return null;
  return { x, y, direction: direction as Direction };
}
