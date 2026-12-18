#!/usr/bin/env node
// Fusionne les graphismes d'un lieu du campus (sols et objets PixelLab) en un atlas Phaser.
//
// Entrée : resources/textures/environment/<lieu>/raw/ (non suivi par Git), un dossier par lieu :
//   - tileset-<bas>-<haut>.png + .json : jeu de tuiles Wang PixelLab (create_topdown_tileset) et
//     ses métadonnées (GET /mcp/tilesets/<id>/metadata). <bas> et <haut> nomment ses deux sols, sans
//     tiret dans chaque nom (« moquette », « chene »…) ;
//   - obj-<nom>.png : objet PixelLab (create_map_object ou image retouchée), fond transparent.
//
// Sortie : src/assets/environment/<lieu>.png + .json (suivis par Git), format « JSON hash » :
//   - images « sol/<bas>-<haut>/<n> » : les 16 tuiles de chaque jeu, 16 × 16 px, non rognées ;
//   - images « objet/<nom> » : rognées à leur partie visible, ancrées en bas au milieu (le pied de
//     l'objet, là où il touche le sol ou le mur) ;
//   - meta.tilesets : pour chaque jeu, ses deux sols et les coins de chaque tuile, dans l'ordre
//     NO, NE, SO, SE (« B » : sol du bas, « H » : sol du haut). Le jeu les assemble en sol continu
//     (src/world/floor.ts).
//
// Usage : npm run environment [-- --in <dossier des lieux> --out <dossier>]
// Sans dépendance ; même entrée, mêmes fichiers (diffs propres).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atlasJson, compose, frame, pack } from './lib/atlas.mjs';
import { opaqueBox, readPng, writePng } from './lib/png.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_IN = join(PACKAGE_ROOT, 'resources/textures/environment');
const DEFAULT_OUT = join(PACKAGE_ROOT, 'src/assets/environment');
const CORNERS = ['NW', 'NE', 'SW', 'SE'];

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const inDir = args.in ? resolve(args.in) : DEFAULT_IN;
  const outDir = args.out ? resolve(args.out) : DEFAULT_OUT;
  if (!existsSync(inDir)) fail(`${rel(inDir)} introuvable : y déposer les exports (voir README)`);

  const places = readdirSync(inDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(inDir, entry.name, 'raw')))
    .map((entry) => entry.name)
    .sort();
  if (places.length === 0) fail(`aucun lieu dans ${rel(inDir)} (attendu : <lieu>/raw/)`);

  mkdirSync(outDir, { recursive: true });
  for (const place of places) buildPlace(place, join(inDir, place, 'raw'), outDir);
}

function buildPlace(place, rawDir, outDir) {
  const files = readdirSync(rawDir).sort();
  const frames = [];
  const tilesets = [];

  for (const file of files.filter((f) => /^tileset-.+\.json$/.test(f))) {
    const name = file.replace(/^tileset-/, '').replace(/\.json$/, '');
    const terrains = name.split('-');
    if (terrains.length !== 2) fail(`${file} : nom attendu tileset-<bas>-<haut>.json`);
    const [lower, upper] = terrains;
    const sheet = readImage(join(rawDir, `tileset-${name}.png`));
    const tiles = tilesOf(JSON.parse(readFileSync(join(rawDir, file), 'utf8')), file);
    const corners = [];
    tiles.forEach((tile, index) => {
      const image = crop(sheet, tile.box);
      frames.push(frame(`sol/${name}/${index}`, image, 0, 0, { x: 0, y: 0, w: image.width, h: image.height }));
      corners.push(CORNERS.map((c) => (tile.corners[c] === 'lower' ? 'B' : 'H')).join(''));
    });
    tilesets.push({ name, lower, upper, tileSize: tiles[0].box.w, corners });
  }

  let objects = 0;
  for (const file of files.filter((f) => /^obj-.+\.png$/.test(f))) {
    const name = file.replace(/^obj-/, '').replace(/\.png$/, '');
    const image = readImage(join(rawDir, file));
    const box = opaqueBox(image);
    if (!box) fail(`${file} : image entièrement transparente`);
    frames.push(frame(`objet/${name}`, image, box.x + box.w / 2, box.y + box.h, box));
    objects++;
  }
  if (frames.length === 0) fail(`${rel(rawDir)} : ni tileset-*.json ni obj-*.png`);

  const { width, height, placed } = pack(frames);
  const meta = { place, tilesets };
  writeFileSync(join(outDir, `${place}.png`), writePng(compose(width, height, placed)));
  writeFileSync(
    join(outDir, `${place}.json`),
    `${JSON.stringify(atlasJson('scripts/build-environment.mjs', `${place}.png`, width, height, placed, meta), null, 2)}\n`,
  );
  console.log(`✓ ${place} : ${tilesets.length} jeux de tuiles, ${objects} objets, ${width}×${height}`);
}

/** Tuiles d'un jeu PixelLab, dans l'ordre de l'image : rectangle et coins de chacune. */
function tilesOf(json, file) {
  const tiles = json?.tileset_data?.tiles;
  if (!Array.isArray(tiles) || tiles.length !== 16) fail(`${file} : 16 tuiles attendues (tileset_data.tiles)`);
  return tiles
    .map((tile) => {
      const b = tile.bounding_box;
      const corners = tile.corners;
      if (!b || !corners || CORNERS.some((c) => corners[c] !== 'lower' && corners[c] !== 'upper')) {
        fail(`${file} : tuile ${tile.name} sans rectangle ou avec un coin inconnu`);
      }
      if (b.width !== b.height) fail(`${file} : tuile ${tile.name} non carrée`);
      return { box: { x: b.x, y: b.y, w: b.width, h: b.height }, corners };
    })
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
}

function crop(image, box) {
  const data = Buffer.alloc(box.w * box.h * 4);
  for (let row = 0; row < box.h; row++) {
    const from = ((box.y + row) * image.width + box.x) * 4;
    image.data.copy(data, row * box.w * 4, from, from + box.w * 4);
  }
  return { width: box.w, height: box.h, data };
}

function readImage(file) {
  try {
    return readPng(file);
  } catch (error) {
    return fail(`${rel(file)} : ${error instanceof Error ? error.message : String(error)}`);
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, '');
    if (key !== 'in' && key !== 'out') fail(`option inconnue « ${argv[i]} » (--in, --out)`);
    args[key] = argv[i + 1] ?? fail(`valeur manquante pour --${key}`);
  }
  return args;
}

/** Chemin relatif au paquet (absolu s'il est en dehors), pour des messages lisibles. */
function rel(path) {
  const r = relative(PACKAGE_ROOT, path);
  return r.startsWith('..') ? path : r;
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}
