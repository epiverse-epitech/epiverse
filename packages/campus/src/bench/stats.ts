// Calculs du relevé de performance (protocole CAMP-01). Aucune dépendance au navigateur ni à Phaser :
// ces fonctions sont testées avec Node (voir test/bench.test.ts).

export interface FrameStats {
  /** Nombre d'images enregistrées. */
  frames: number;
  /** Durée couverte par ces images, en secondes. */
  durationS: number;
  /** Nombre de fenêtres complètes d'une seconde utilisées pour les FPS. */
  windows: number;
  /** Médiane des FPS par fenêtre d'une seconde. */
  fpsMedian: number;
  /** 5e percentile des FPS par fenêtre d'une seconde : les 5 % les plus lentes sont en dessous. */
  fpsP5: number;
  /** Médiane des durées entre deux images, en millisecondes. */
  frameTimeMedianMs: number;
  /** 95e percentile des durées entre deux images, en millisecondes (calculé sur les images brutes). */
  frameTimeP95Ms: number;
  frameTimeMaxMs: number;
}

/** Percentile avec interpolation linéaire entre les deux valeurs voisines. p va de 0 à 100. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) throw new Error('percentile : aucune valeur');
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const a = sorted[low] ?? 0;
  const b = sorted[Math.ceil(rank)] ?? a;
  return a + (b - a) * (rank - low);
}

/**
 * Images par seconde de chaque fenêtre complète d'une seconde. Chaque image compte dans la fenêtre
 * où elle se termine ; une seconde sans aucune image compte pour 0. La dernière fenêtre
 * incomplète est ignorée.
 */
export function fpsPerSecond(frameTimes: readonly number[]): number[] {
  const total = frameTimes.reduce((sum, t) => sum + t, 0);
  // Tolérance d'une milliseconde : des durées décimales additionnées tombent rarement juste.
  const counts = new Array<number>(Math.floor((total + 1) / 1000)).fill(0);
  let end = 0;
  for (const frameTime of frameTimes) {
    end += frameTime;
    const index = Math.max(0, Math.ceil((end - 1) / 1000) - 1);
    if (index < counts.length) counts[index] = (counts[index] ?? 0) + 1;
  }
  return counts;
}

export function computeStats(frameTimes: readonly number[]): FrameStats {
  const perSecond = fpsPerSecond(frameTimes);
  if (perSecond.length === 0) throw new Error('Relevé trop court : il faut au moins une seconde complète');
  const round = (value: number): number => Math.round(value * 100) / 100;
  return {
    frames: frameTimes.length,
    durationS: round(frameTimes.reduce((sum, t) => sum + t, 0) / 1000),
    windows: perSecond.length,
    fpsMedian: round(percentile(perSecond, 50)),
    fpsP5: round(percentile(perSecond, 5)),
    frameTimeMedianMs: round(percentile(frameTimes, 50)),
    frameTimeP95Ms: round(percentile(frameTimes, 95)),
    frameTimeMaxMs: round(frameTimes.reduce((max, t) => Math.max(max, t), 0)),
  };
}
