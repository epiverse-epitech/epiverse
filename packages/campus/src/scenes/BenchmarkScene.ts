import Phaser from 'phaser';
import { Avatar } from '../avatar/Avatar';
import { preloadAvatarSheets } from '../avatar/assets';
import { PRESETS } from '../avatar/catalog';
import { DEFAULT_LOOK } from '../avatar/layers';
import { ROUTE_CENTER, routeAt } from '../bench/route';
import { preloadEnvironment } from '../world/environment';
import { MAPS, START } from '../world/maps';
import type { MapDefinition } from '../world/types';
import { World } from '../world/World';

/** Zoom fixe de la mesure : le même sur tous les appareils. */
export const BENCHMARK_ZOOM = 1;

/** Carte de la mesure : celle de l'arrivée sur le campus (le parvis). */
function benchmarkMap(): MapDefinition {
  const def = MAPS[START.map];
  if (!def) throw new Error(`[campus] carte « ${START.map} » inconnue`);
  return def;
}

/**
 * Scène de référence pour mesurer les performances : la carte d'arrivée du campus et un nombre
 * donné d'avatars qui marchent sur des trajets fixes. La caméra ne bouge pas et les gestes sont
 * ignorés.
 * Les mêmes décors et le même avatar que le campus, sans le suivi de caméra.
 */
export class BenchmarkScene extends Phaser.Scene {
  private avatars: Avatar[] = [];
  private elapsed = 0;
  private readonly count: number;

  constructor(count: number) {
    super('benchmark');
    this.count = count;
  }

  preload(): void {
    preloadAvatarSheets(this);
    preloadEnvironment(this, benchmarkMap().place);
  }

  create(): void {
    new World(this, benchmarkMap());
    this.elapsed = 0;
    this.avatars = Array.from({ length: this.count }, (_, index) => {
      const look = PRESETS[index % PRESETS.length]?.look ?? DEFAULT_LOOK;
      return new Avatar(this, 0, 0, look);
    });
    this.cameras.main.setZoom(BENCHMARK_ZOOM).centerOn(ROUTE_CENTER.x, ROUTE_CENTER.y);
    // En mode RESIZE, la vue change de taille avec la fenêtre : on garde le même point au centre
    const recenter = (): void => {
      this.cameras.main.centerOn(ROUTE_CENTER.x, ROUTE_CENTER.y);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, recenter);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, recenter));
    this.place();
  }

  override update(_time: number, delta: number): void {
    this.elapsed += delta / 1000;
    this.place();
  }

  private place(): void {
    this.avatars.forEach((avatar, index) => {
      const point = routeAt(index, this.count, this.elapsed);
      avatar.setPosition(point.x, point.y).setDepth(point.y);
      avatar.walk(point.direction);
    });
  }
}
