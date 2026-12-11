// Atlas des lieux du campus, produits par scripts/build-environment.mjs (npm run environment) dans
// src/assets/environment/ : un par lieu (epitech-lyon…), avec les tuiles de sol, les objets et la
// description des jeux de tuiles (meta.tilesets).
import type Phaser from 'phaser';
import type { Terrain } from './types';

/** Un jeu de tuiles Wang : 16 tuiles raccordant deux sols, coins de chacune (NO, NE, SO, SE). */
export interface TilesetInfo {
  name: string;
  lower: Terrain;
  upper: Terrain;
  tileSize: number;
  /** Une chaîne par tuile (image « sol/<name>/<i> ») : « B » = sol du bas, « H » = sol du haut. */
  corners: readonly string[];
}

export interface Environment {
  /** Clé de l'atlas dans le gestionnaire de textures de Phaser. */
  key: string;
  image: string;
  data: object;
  tilesets: readonly TilesetInfo[];
}

const IMAGES = import.meta.glob<string>('../assets/environment/*.png', { eager: true, query: '?url', import: 'default' });
const ATLASES = import.meta.glob<unknown>('../assets/environment/*.json', { eager: true, import: 'default' });

/** L'atlas d'un lieu ; erreur explicite s'il manque ou s'il est mal formé. */
export function environment(place: string): Environment {
  const data = ATLASES[`../assets/environment/${place}.json`];
  const image = IMAGES[`../assets/environment/${place}.png`];
  if (!isObject(data) || !image) {
    throw new Error(`[environment] atlas « ${place} » absent de src/assets/environment/ (npm run environment)`);
  }
  const meta = data.meta;
  if (!isObject(meta) || !Array.isArray(meta.tilesets)) throw new Error(`[environment] ${place}.json : meta.tilesets manquant`);
  return { key: `environment_${place}`, image, data, tilesets: meta.tilesets as TilesetInfo[] };
}

/** À appeler dans preload() : déclare l'atlas du lieu au chargeur de Phaser (une seule fois par jeu). */
export function preloadEnvironment(scene: Phaser.Scene, place: string): void {
  const env = environment(place);
  if (!scene.textures.exists(env.key)) scene.load.atlas(env.key, env.image, env.data);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
