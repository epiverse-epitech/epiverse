#!/usr/bin/env node
// Fusionne les images des exports de personnages en atlas de textures Phaser.
//
// Entrée : resources/ (non suivi par Git). Tous les fichiers .json y sont lus ; deux formats sont
// traités, quel que soit le nom du fichier, les autres JSON sont ignorés. Les images sont cherchées
// à côté du fichier.
// - Export de personnage (format de paperdoll.json : tailles, directions, poses, animations,
//   emplacements) : poses/<calque>/<direction>.png et
//   animations/<n>_<action>/<direction>/<calque>/<numéro>.png. Donne le corps (calque body).
// - Export d'équipement (format de outfit.json, l'archive « outfit » de PixelLab) : un calque par
//   vêtement, items/<dossier>/rotations/<direction>.png et
//   items/<dossier>/animations/<animation>/<direction>/frame_NNN.png. Les vêtements sont alignés
//   pixel pour pixel sur le corps nu (bare/), qui sert à mesurer la silhouette.
// L'entité est le dossier placé sous resources/textures/entity/ (ex. « player »).
//
// Sortie : src/assets/atlases/ (suivi par Git), un atlas par entité, calque et variante, nommé
// <entité>_<calque>_<variante> (ex. player_body_base.png + .json, format « JSON hash » de Phaser).
// Le bloc « meta » de chaque atlas le décrit (entité, calque, variante, silhouette) : au démarrage,
// l'app parcourt ces atlas pour construire son registre de textures (src/assets/TextureLoader.ts).
//
// Chaque image est rognée à sa partie visible. Son point d'ancrage (pivot) est placé sous les
// pieds : Phaser l'applique à chaque image d'animation, quelle que soit la taille de la toile.
//
// Usage : npm run atlases [-- --in <dossier à parcourir> --out <dossier>]
// Sans dépendance : PNG lus et écrits avec node:zlib (RGBA 8 bits non entrelacé uniquement).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atlasJson, compose, frame, pack } from './lib/atlas.mjs';
import { opaqueBox, readPng, writePng } from './lib/png.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_IN = join(PACKAGE_ROOT, 'resources');
const DEFAULT_OUT = join(PACKAGE_ROOT, 'src/assets/atlases');

/** Points cardinaux de l'export → directions de l'app (src/avatar/layout.ts). */
const COMPASS = {
  south: 'down',
  'south-east': 'down-right',
  east: 'right',
  'north-east': 'up-right',
  north: 'up',
  'north-west': 'up-left',
  west: 'left',
  'south-west': 'down-left',
};
/** Actions de l'export → états de l'avatar (src/avatar/animations.ts). Les autres gardent leur nom. */
const ACTIONS = { Walking: 'walk' };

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

  // 1. Repérer les exports parmi tous les .json
  const exports = [];
  for (const file of findJsonFiles(inDir)) {
    let json;
    try {
      json = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      console.log(`· ${rel(file)} : JSON invalide, ignoré`);
      continue;
    }
    const kind = isOutfit(json) ? 'outfit' : 'paperdoll';
    const problem = kind === 'outfit' ? outfitProblem(json) : exportProblem(json);
    if (problem) {
      console.log(`· ${rel(file)} : pas un export de personnage ni d'équipement (${problem}), ignoré`);
      continue;
    }
    const entity = entityOf(file, inDir);
    if (!entity) {
      console.warn(`! ${rel(file)} : hors de textures/entity/<entité>/, ignoré`);
      continue;
    }
    exports.push({ file, entity, [kind]: json });
  }
  if (exports.length === 0) fail(`aucun export de personnage trouvé dans ${rel(inDir)}`);

  // 2. Lister les atlas à produire et vérifier que leurs noms sont uniques
  const jobs = exports.flatMap((source) =>
    (source.outfit ? outfitLayers(source.outfit) : layersOf(source.paperdoll)).map((l) => ({
      ...l,
      ...source,
      name: identifier(`${source.entity}_${l.layer}_${l.variant}`),
    })),
  );
  const seen = new Map();
  for (const job of jobs) {
    if (seen.has(job.name)) fail(`texture « ${job.name} » produite deux fois : ${rel(seen.get(job.name))} et ${rel(job.file)}`);
    seen.set(job.name, job.file);
  }

  rmSync(outDir, { recursive: true, force: true }); // dossier généré : on repart de zéro
  mkdirSync(outDir, { recursive: true });

  // 3. Produire les atlas
  const silhouettes = new Map(); // une mesure par export, partagée par ses calques
  let written = 0;
  for (const job of jobs) {
    const root = dirname(job.file);
    const source = job.outfit ?? job.paperdoll;
    const directions = source.directions.map((n) => [n, COMPASS[n] ?? fail(`${rel(job.file)} : direction inconnue « ${n} »`)]);
    const pose = job.outfit ? rotationPath(root, job.folder, directions[0][0]) : posePath(root, job.folder, directions[0][0]);
    if (!existsSync(pose)) {
      console.warn(`! ${job.name} : pas d'images (${job.folder}), variante ignorée`);
      continue;
    }
    if (!silhouettes.has(job.file)) {
      // Export d'équipement : mesurée sur le corps nu, identique au corps de l'export de personnage
      const body = (n) => (job.outfit ? rotationPath(root, 'bare', n) : posePath(root, 'base', n));
      silhouettes.set(job.file, measure(directions.map(([n]) => readImage(body(n)))));
    }
    const silhouette = silhouettes.get(job.file);
    const frames = job.outfit ? outfitFrames(job, root, directions, silhouette) : framesOf(job, root, directions, silhouette);
    if (!frames) continue; // vêtement pas encore porté sur toutes ses animations (averti)
    const { width, height, placed } = pack(frames);
    const meta = {
      texture: job.name,
      entity: job.entity,
      layer: job.layer,
      variant: job.variant,
      source: rel(job.file),
      // En pixels du dessin. feetY : bas des pieds dans une image de repos.
      silhouette,
    };
    writeFileSync(join(outDir, `${job.name}.png`), writePng(compose(width, height, placed)));
    writeFileSync(join(outDir, `${job.name}.json`), `${JSON.stringify(atlasJson('scripts/build-atlases.mjs', `${job.name}.png`, width, height, placed, meta), null, 2)}\n`);
    written++;
    console.log(`✓ ${job.name} : ${frames.length} images, ${width}×${height}`);
  }
  if (written === 0) fail('aucun atlas produit');
  console.log(`✓ ${written} atlas dans ${rel(outDir)}`);
}

// --- Exports --------------------------------------------------------------------------------

/** Tous les .json sous un dossier (dossiers cachés exclus), dans un ordre stable. */
function findJsonFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findJsonFiles(path));
    else if (entry.name.endsWith('.json')) found.push(path);
  }
  return found;
}

function isObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isNumber(v) {
  return typeof v === 'number' && v > 0;
}
function isString(v) {
  return typeof v === 'string' && v.length > 0;
}
/** Dossier relatif qui reste sous l'export (ni absolu, ni « .. »). */
function isFolder(v) {
  return isString(v) && !v.startsWith('/') && !v.split(/[\\/]/).includes('..');
}

/** Raison pour laquelle un JSON n'est pas un export de personnage, ou null s'il en est un. */
function exportProblem(json) {
  if (!isObject(json)) return "pas un objet";
  if (!isObject(json.size) || !isNumber(json.size.width) || !isNumber(json.size.height)) return 'size';
  if (!Array.isArray(json.directions) || json.directions.length === 0 || !json.directions.every(isString)) return 'directions';
  if (!Array.isArray(json.poses) || json.poses.length === 0 || !json.poses.every((p) => isString(p?.folder))) return 'poses';
  if (
    !Array.isArray(json.animations) ||
    !json.animations.every((a) => isString(a?.action) && Array.isArray(a.directions) && isObject(a.canvas))
  ) {
    return 'animations';
  }
  if (
    json.slots !== undefined &&
    !(Array.isArray(json.slots) &&
      json.slots.every((s) => isString(s?.name) && Array.isArray(s.variants) && s.variants.every((v) => isString(v?.name) && isString(v?.folder))))
  ) {
    return 'slots';
  }
  return null;
}

/** Un export d'équipement se reconnaît à son ordre d'empilement et à sa liste de vêtements. */
function isOutfit(json) {
  return isObject(json) && json.draw_order !== undefined && json.items !== undefined;
}

/** Raison pour laquelle un outfit.json n'est pas utilisable, ou null. */
function outfitProblem(json) {
  if (!isObject(json.canvas) || !isNumber(json.canvas.width) || !isNumber(json.canvas.height)) return 'canvas';
  if (!Array.isArray(json.directions) || json.directions.length === 0 || !json.directions.every(isString)) return 'directions';
  if (!Array.isArray(json.items) || !json.items.every((i) => isString(i?.item_id) && isString(i.slot) && isString(i.name) && isFolder(i.folder))) {
    return 'items';
  }
  if (
    !Array.isArray(json.animations) ||
    !json.animations.every((a) => isString(a?.name) && isFolder(a.folder) && isObject(a.framing) && isObject(a.directions))
  ) {
    return 'animations';
  }
  return null;
}

/** Entité d'un export : le dossier placé sous textures/entity/ (ex. « player »), ou null. */
function entityOf(file, inDir) {
  const parts = relative(inDir, file).split(sep);
  const at = parts.findIndex((p, i) => p === 'entity' && parts[i - 1] === 'textures');
  return at >= 0 && at + 2 < parts.length ? parts[at + 1] : null;
}

/** Calques d'un export : la silhouette (dossier « base »), puis une variante par emplacement. */
function layersOf(paperdoll) {
  const layers = [{ layer: 'body', variant: 'base', folder: 'base' }];
  for (const slot of paperdoll.slots ?? []) {
    for (const v of slot.variants) layers.push({ layer: slot.name, variant: v.name, folder: v.folder });
  }
  return layers;
}

/** Images d'un calque : une pose de repos par direction, puis les images de chaque animation. */
function framesOf(job, root, directions, silhouette) {
  // Pour chaque action, l'entrée qui couvre le plus de directions. Les dossiers sont numérotés
  // dans l'ordre de l'export : 1_Walking, 2_Walking…
  const animations = new Map();
  job.paperdoll.animations.forEach((animation, index) => {
    const best = animations.get(animation.action);
    if (!best || animation.directions.length > best.directions.length) {
      animations.set(animation.action, { ...animation, folder: `${index + 1}_${animation.action}` });
    }
  });

  const poseWidth = job.paperdoll.size.width;
  const frames = [];
  for (const [name, direction] of directions) {
    // Repos : la pose, ancrée sous les pieds au milieu de la toile
    frames.push(frame(`idle/${direction}`, readImage(posePath(root, job.folder, name)), poseWidth / 2, silhouette.feetY));
    for (const [action, animation] of animations) {
      const canvas = animation.canvas[name];
      if (!canvas) continue; // cette animation n'existe pas dans cette direction
      const dir = join(root, 'animations', animation.folder, name, job.folder);
      frames.push(...animationFrames(dir, canvas, `${ACTIONS[action] ?? identifier(action)}/${direction}`, poseWidth, silhouette));
    }
  }
  return frames;
}

/** Calques d'un export d'équipement : un par vêtement (le corps vient de l'export de personnage). */
function outfitLayers(outfit) {
  return outfit.items.map((item) => ({ layer: identifier(item.slot), variant: identifier(item.name), folder: item.folder, item }));
}

/**
 * Images d'un vêtement : une pose de repos par direction, puis les images de chaque animation.
 * Pour chaque action, on prend l'animation qui couvre le plus de directions, comme pour le corps.
 * Le vêtement doit y être porté dans toutes ses directions, sinon le joueur le perdrait en
 * marchant : null (variante ignorée) tant qu'il ne l'est pas.
 */
function outfitFrames(job, root, directions, silhouette) {
  const { outfit, item } = job;
  const covered = (animation) => Object.keys(animation.framing).length;
  const animations = new Map();
  for (const animation of outfit.animations) {
    const action = ACTIONS[animation.name] ?? identifier(animation.name);
    const best = animations.get(action);
    if (!best || covered(animation) > covered(best)) animations.set(action, animation);
  }
  for (const animation of animations.values()) {
    const missing = Object.keys(animation.framing).filter((n) => !animation.directions[n]?.items_on?.includes(item.item_id));
    if (missing.length > 0) {
      console.warn(`! ${job.name} : pas porté sur « ${animation.name} » (${missing.join(', ')}), variante ignorée`);
      return null;
    }
  }

  const poseWidth = outfit.canvas.width;
  const frames = [];
  for (const [name, direction] of directions) {
    frames.push(frame(`idle/${direction}`, readImage(rotationPath(root, item.folder, name)), poseWidth / 2, silhouette.feetY));
    for (const [action, animation] of animations) {
      const canvas = animation.framing[name];
      if (!canvas) continue; // cette animation n'existe pas dans cette direction
      const dir = join(root, item.folder, 'animations', animation.folder, name);
      const images = animationFrames(dir, canvas, `${action}/${direction}`, poseWidth, silhouette);
      const expected = animation.directions[name]?.frames;
      if (expected !== undefined && images.length !== expected) fail(`${rel(dir)} : ${images.length} images, attendu ${expected}`);
      frames.push(...images);
    }
  }
  return frames;
}

/**
 * Images d'une animation dans une direction (ordre des noms de fichiers), nommées <prefix>/00…
 * Le personnage est décalé de (dx, dy) dans la toile de l'animation : l'ancrage suit.
 */
function animationFrames(dir, canvas, prefix, poseWidth, silhouette) {
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')).sort() : [];
  if (files.length === 0) fail(`aucune image dans ${rel(dir)}`);
  return files.map((file, index) => {
    const image = readImage(join(dir, file));
    if (image.width !== canvas.width || image.height !== canvas.height) {
      fail(`${rel(join(dir, file))} : ${image.width}×${image.height}, attendu ${canvas.width}×${canvas.height}`);
    }
    return frame(`${prefix}/${String(index).padStart(2, '0')}`, image, poseWidth / 2 + canvas.dx, silhouette.feetY + canvas.dy);
  });
}

/**
 * Image de repos d'un calque. Hypothèse pour les emplacements (pas encore vus dans un export) :
 * le dossier du calque est le dernier avant l'image, comme pour les animations.
 */
function posePath(root, folder, direction) {
  return join(root, 'poses', folder, `${direction}.png`);
}

/** Image de repos dans un export d'équipement (corps nu « bare » ou dossier d'un vêtement). */
function rotationPath(root, folder, direction) {
  return join(root, folder, 'rotations', `${direction}.png`);
}

/** Bas des pieds et taille de la silhouette, sur toutes les directions. */
function measure(images) {
  const boxes = images.map(opaqueBox).filter(Boolean);
  if (boxes.length === 0) fail('poses de repos entièrement transparentes');
  const feetY = Math.max(...boxes.map((b) => b.y + b.h));
  return {
    width: Math.max(...boxes.map((b) => b.w)),
    height: feetY - Math.min(...boxes.map((b) => b.y)),
    feetY,
  };
}

/** Lit un PNG ; un format non pris en charge arrête le script avec le nom du fichier. */
function readImage(file) {
  try {
    return readPng(file);
  } catch (error) {
    return fail(`${rel(file)} : ${error instanceof Error ? error.message : String(error)}`);
  }
}

// --- Divers ---------------------------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, '');
    if (key !== 'in' && key !== 'out') fail(`option inconnue « ${argv[i]} » (--in, --out)`);
    args[key] = argv[i + 1] ?? fail(`valeur manquante pour --${key}`);
  }
  return args;
}

/** Nom utilisable comme identifiant (TextureLoader.registry.player_body_base) : minuscules, chiffres, « _ ». */
function identifier(text) {
  // NFD sépare les accents (\p{M}) des lettres : « é » → « e »
  const id = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return /^[a-z]/.test(id) ? id : `t_${id}`;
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
