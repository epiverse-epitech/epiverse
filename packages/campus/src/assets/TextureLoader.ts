// Registre des textures du jeu, construit au démarrage en parcourant les atlas générés par
// scripts/build-atlases.mjs (npm run atlases) dans src/assets/atlases/. Chaque atlas se décrit
// lui-même (bloc « meta » : entité, calque, variante, silhouette) : en ajouter un ne demande pas
// de toucher au code. Le rendu récupère une texture par son nom :
//   TextureLoader.registry.player_body_base   (undefined si l'atlas n'existe pas)
//   TextureLoader.get('player_body_base')     (erreur explicite si l'atlas n'existe pas)
import type Phaser from 'phaser';

/** Mesures de la silhouette d'une entité, en pixels du dessin. feetY : bas des pieds au repos. */
export interface Silhouette {
  width: number;
  height: number;
  feetY: number;
}

export interface TextureEntry {
  /** Nom de la texture : clé du registre et du gestionnaire de textures de Phaser. */
  readonly key: string;
  /** Entité dessinée (dossier sous resources/textures/entity/), ex. « player ». */
  readonly entity: string;
  readonly layer: string;
  readonly variant: string;
  readonly silhouette: Silhouette;
  /** Noms des images de l'atlas : idle/down, walk/down/00… */
  readonly frames: readonly string[];
  /** Adresse de l'image de l'atlas (fichier copié dans dist/ par Vite au build). */
  readonly image: string;
  /** Contenu du JSON de l'atlas, transmis tel quel à Phaser. */
  readonly data: object;
}

// Vite trouve les fichiers à la compilation : chaque image devient son adresse, chaque JSON son contenu.
const IMAGES = import.meta.glob<string>('./atlases/*.png', { eager: true, query: '?url', import: 'default' });
const ATLASES = import.meta.glob<unknown>('./atlases/*.json', { eager: true, import: 'default' });

const registry: Record<string, TextureEntry> = {};
for (const [path, json] of Object.entries(ATLASES)) {
  const entry = readAtlas(path, json);
  // Un atlas invalide est écarté avec un avertissement : les autres restent utilisables.
  if (typeof entry === 'string') console.warn(`[TextureLoader] ${path} ignoré : ${entry}`);
  else registry[entry.key] = entry;
}

export const TextureLoader = {
  /** Toutes les textures valides, par nom. */
  registry: Object.freeze(registry) as Readonly<Record<string, TextureEntry>>,

  /** La texture de ce nom ; erreur explicite si elle n'existe pas (atlas pas généré ?). */
  get(name: string): TextureEntry {
    const entry = registry[name];
    if (!entry) throw new Error(`[TextureLoader] texture « ${name} » absente de src/assets/atlases/ (npm run atlases)`);
    return entry;
  },

  /** Les textures d'une entité (ex. tous les calques et variantes du joueur). */
  ofEntity(entity: string): TextureEntry[] {
    return Object.values(registry).filter((entry) => entry.entity === entity);
  },

  /** À appeler dans preload() : déclare les atlas donnés (par défaut, tous) au chargeur de Phaser. */
  preload(scene: Phaser.Scene, entries: readonly TextureEntry[] = Object.values(registry)): void {
    for (const entry of entries) {
      // Les textures sont rangées dans le gestionnaire du jeu : on ne recharge pas une clé existante.
      if (!scene.textures.exists(entry.key)) scene.load.atlas(entry.key, entry.image, entry.data);
    }
  },
};

/** Vérifie un atlas et en fait une entrée du registre, ou renvoie la raison de son rejet. */
function readAtlas(path: string, json: unknown): TextureEntry | string {
  const name = path.replace(/^\.\/atlases\//, '').replace(/\.json$/, '');
  if (!isObject(json) || !isObject(json.frames) || !isObject(json.meta)) return 'pas un atlas Phaser (frames, meta)';
  const { frames, meta } = json;
  const names = Object.keys(frames);
  if (names.length === 0) return 'aucune image';
  if (meta.texture !== name) return `meta.texture (« ${String(meta.texture)} ») différent du nom du fichier`;
  if (!isText(meta.entity) || !isText(meta.layer) || !isText(meta.variant)) return 'meta.entity, layer ou variant manquant';
  const { silhouette } = meta;
  if (!isObject(silhouette) || !isSize(silhouette.width) || !isSize(silhouette.height) || !isSize(silhouette.feetY)) {
    return 'meta.silhouette invalide';
  }
  const image = isText(meta.image) ? IMAGES[`./atlases/${meta.image}`] : undefined;
  if (!image) return `image « ${String(meta.image)} » introuvable`;
  return {
    key: name,
    entity: meta.entity,
    layer: meta.layer,
    variant: meta.variant,
    silhouette: { width: silhouette.width, height: silhouette.height, feetY: silhouette.feetY },
    frames: names,
    image,
    data: json,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isSize(value: unknown): value is number {
  return typeof value === 'number' && value > 0;
}
