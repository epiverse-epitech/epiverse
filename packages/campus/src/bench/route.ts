// Trajets fixes de la scène de mesure. La position ne dépend que du temps écoulé, jamais du nombre
// d'images : un appareil lent et un appareil rapide jouent exactement le même scénario.

/** Centre des trajets, en pixels du monde : sur le parvis (carte de 640 × 480), entre les massifs. */
export const ROUTE_CENTER = { x: 480, y: 320 } as const;
/** Vitesse de marche, comme l'avatar du campus. */
const SPEED = 80;
/** Nombre de boucles rectangulaires imbriquées. */
const RINGS = 5;

export interface RoutePoint {
  x: number;
  y: number;
  direction: 'down' | 'left' | 'right' | 'up';
}

/**
 * Position de l'avatar numéro index (sur count) après seconds secondes. Chaque avatar fait le tour
 * d'un rectangle autour de ce centre, dans le sens des aiguilles d'une montre. Les rectangles
 * restent assez petits pour que tout le monde soit visible sur un téléphone au zoom ×1.
 */
export function routeAt(index: number, count: number, seconds: number): RoutePoint {
  const ring = index % RINGS;
  const halfWidth = 56 + ring * 18;
  const halfHeight = 56 + ring * 26;
  const width = halfWidth * 2;
  const height = halfHeight * 2;
  const perimeter = 2 * (width + height);
  const left = ROUTE_CENTER.x - halfWidth;
  const top = ROUTE_CENTER.y - halfHeight;

  let d = ((index / count) * perimeter + seconds * SPEED) % perimeter;
  if (d < width) return { x: left + d, y: top, direction: 'right' };
  d -= width;
  if (d < height) return { x: left + width, y: top + d, direction: 'down' };
  d -= height;
  if (d < width) return { x: left + width - d, y: top + height, direction: 'left' };
  d -= width;
  return { x: left, y: top + height - d, direction: 'up' };
}
