// Construit une carte dans une scène : image de fond (sol, murs, décor peint), objets triés avec
// l'avatar, cases infranchissables, portes et endroits à toucher.
import type Phaser from 'phaser';
import { paintBackground } from './background';
import { environment } from './environment';
import { block, parsePlan } from './grid';
import { MAPS } from './maps';
import { Navigation } from './navigation';
import { TILE, type Door, type MapDefinition, type Point, type Spot, type TileRect } from './types';

/** Profondeur de l'image de fond : sous tout ce qui se trie par la hauteur des pieds (≥ 0). */
const BACKGROUND_DEPTH = -1;
const SHADOW = 'rgba(0, 0, 0, 0.22)';

/** Où mène un toucher : un point où se tenir, et la porte ou l'endroit qui s'y trouve. */
export interface TapTarget {
  stand: Point;
  door?: Door;
  spot?: Spot;
}

export class World {
  readonly def: MapDefinition;
  /** Taille de la carte, en pixels du monde. */
  readonly width: number;
  readonly height: number;
  readonly nav: Navigation;

  constructor(scene: Phaser.Scene, def: MapDefinition) {
    this.def = def;
    const grid = parsePlan(def);
    for (const prop of def.props) if (prop.solid) block(grid, prop.solid);
    for (const solid of def.solids ?? []) block(grid, solid);
    this.width = grid.columns * TILE;
    this.height = grid.rows * TILE;
    this.nav = new Navigation(grid);
    this.check();

    const env = environment(def.place);
    // L'image de fond est dessinée une fois par carte, puis réutilisée (retour dans une salle)
    const key = `fond_${def.id}`;
    if (!scene.textures.exists(key)) {
      const canvas = paintBackground(scene, def, grid, env, (painter) => {
        // Ombre au sol sous chaque objet
        for (const prop of def.props) {
          const frame = scene.textures.getFrame(env.key, `objet/${prop.object}`);
          const rx = prop.shadow ?? Math.round(frame.cutWidth * 0.4);
          if (rx > 0) painter.ellipse(prop.x, prop.y - 1, rx, Math.max(2, Math.round(rx / 4)), SHADOW);
        }
      });
      scene.textures.addCanvas(key, canvas);
    }
    scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(BACKGROUND_DEPTH);

    for (const prop of def.props) {
      const image = scene.add.image(prop.x, prop.y, env.key, `objet/${prop.object}`);
      // Le pied de l'objet (point d'ancrage écrit par scripts/build-environment.mjs) est en (x, y)
      image.setOrigin(image.frame.pivotX, image.frame.pivotY).setFlipX(prop.flipX ?? false);
      // Plus bas à l'écran = devant : même règle que l'avatar
      image.setDepth(prop.y);
    }
  }

  /** La porte dont la zone contient les pieds, s'il y en a une. */
  doorAt(x: number, y: number): Door | undefined {
    return this.def.doors.find((door) => contains(door.area, x, y - 1));
  }

  /**
   * Ce que vise un toucher en (x, y) : une porte (son dessin sur le mur ou sa zone), un endroit
   * (comptoir…), ou rien. L'avatar ira au point `stand`.
   */
  tapTarget(x: number, y: number): TapTarget | undefined {
    const door = this.def.doors.find((d) => contains(d.tap ?? d.area, x, y) || contains(d.area, x, y));
    if (door) return { stand: doorStand(door), door };
    const spot = this.def.spots.find((s) => contains(s.tap, x, y));
    if (spot) return { stand: spot.stand, spot };
    return undefined;
  }

  /** Vérifie la carte (points d'arrivée, portes, destinations) : une erreur ici est une faute de plan. */
  private check(): void {
    const { id, spawns, doors, spots } = this.def;
    for (const [name, spawn] of Object.entries(spawns)) {
      if (!this.nav.canStand(spawn.x, spawn.y)) throw new Error(`[carte ${id}] arrivée « ${name} » dans un obstacle`);
      if (this.doorAt(spawn.x, spawn.y)) throw new Error(`[carte ${id}] arrivée « ${name} » dans une porte`);
    }
    for (const door of doors) {
      const stand = doorStand(door);
      if (!this.nav.canStand(stand.x, stand.y)) throw new Error(`[carte ${id}] porte « ${door.id} » : zone infranchissable`);
      if (!door.to === !door.place) throw new Error(`[carte ${id}] porte « ${door.id} » : il faut soit « to », soit « place »`);
      if (door.to && !MAPS[door.to.map]?.spawns[door.to.spawn]) {
        throw new Error(`[carte ${id}] porte « ${door.id} » : destination ${door.to.map}/${door.to.spawn} inconnue`);
      }
    }
    for (const spot of spots) {
      if (!this.nav.canStand(spot.stand.x, spot.stand.y)) throw new Error(`[carte ${id}] endroit « ${spot.id} » : point inaccessible`);
    }
  }
}

function contains([x, y, width, height]: TileRect, px: number, py: number): boolean {
  return px >= x * TILE && px < (x + width) * TILE && py >= y * TILE && py < (y + height) * TILE;
}

/** Où se tenir pour franchir une porte : au milieu de sa zone, dans sa dernière rangée. */
function doorStand(door: Door): Point {
  const [x, y, width, height] = door.area;
  return { x: (x + width / 2) * TILE, y: (y + height) * TILE - 4 };
}
