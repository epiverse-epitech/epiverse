// Tests des calculs de la mesure des performances. Lancés par Node, qui lit le TypeScript tel quel.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routeAt } from '../src/bench/route.ts';
import { computeStats, fpsPerSecond, percentile } from '../src/bench/stats.ts';

test('percentile : interpole entre les deux valeurs voisines', () => {
  assert.equal(percentile([30, 10, 20], 50), 20);
  assert.equal(percentile([10, 20], 50), 15);
  assert.equal(percentile([0, 10, 20, 30, 40], 95), 38);
  assert.throws(() => percentile([], 50));
});

test('60 images par seconde régulières', () => {
  const stats = computeStats(new Array<number>(600).fill(1000 / 60));
  assert.equal(stats.windows, 10);
  assert.equal(stats.fpsMedian, 60);
  assert.equal(stats.fpsP5, 60);
  assert.equal(stats.frameTimeP95Ms, 16.67);
});

test('une seconde sans image compte pour 0 FPS', () => {
  assert.deepEqual(fpsPerSecond([500, 500, 2000]), [2, 0, 1]);
});

test('les lenteurs font baisser le p5 sans changer la médiane', () => {
  const fast = new Array<number>(9 * 50).fill(20); // 9 secondes à 50 FPS
  const slow = new Array<number>(10).fill(100); // 1 seconde à 10 FPS
  const stats = computeStats([...fast, ...slow]);
  assert.equal(stats.fpsMedian, 50);
  assert.equal(stats.fpsP5, 28);
  assert.equal(stats.frameTimeMaxMs, 100);
});

test('un relevé de moins d’une seconde est refusé', () => {
  assert.throws(() => computeStats([16, 16]));
});

test('les trajets ne dépendent que du temps et restent visibles au zoom ×1 sur téléphone', () => {
  assert.deepEqual(routeAt(7, 50, 12.5), routeAt(7, 50, 12.5));
  for (let index = 0; index < 50; index++) {
    for (let seconds = 0; seconds < 60; seconds += 0.5) {
      const { x, y } = routeAt(index, 50, seconds);
      assert.ok(Math.abs(x - 480) <= 128 && Math.abs(y - 320) <= 160, `avatar ${index} à ${seconds} s : ${x}, ${y}`);
    }
  }
});
