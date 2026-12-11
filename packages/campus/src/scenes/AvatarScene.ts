import Phaser from 'phaser';
import { Avatar } from '../avatar/Avatar';
import { createAllAvatarAnimations, preloadAvatarSheets } from '../avatar/assets';
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  BODY_CENTER,
  DIRECTIONS,
  TURN_AROUND,
  TURN_STEP_MS,
  type Direction,
} from '../avatar/layout';
import { DEFAULT_LOOK, type AvatarLook } from '../avatar/layers';
import { CameraController } from '../camera/CameraController';
import type { Rect } from '../camera/framing';
import { CAMERA_COMMAND, DRESSING_END, DRESSING_START, ENTER_BUILDING, SET_LOOK, type CameraCommand } from '../events';
import { PointerGestures } from '../input/PointerGestures';
import { preloadEnvironment } from '../world/environment';
import { MAPS, PLACES, START } from '../world/maps';
import { TILE, type Door, type Point } from '../world/types';
import { World, type TapTarget } from '../world/World';

/** Vitesse de marche, en pixels du monde par seconde (5 tuiles de 45 cm : environ 2,3 m/s). */
const SPEED = 80;
/** Taille minimale d'une cible tactile, en pixels d'écran. */
const TOUCH_TARGET = 44;
/** Durée du fondu au noir quand on passe une porte, en millisecondes. */
const FADE_MS = 200;

/** Ce que la scène reçoit à son lancement, et à chaque passage de porte (scene.restart). */
export interface AvatarSceneData {
  map?: string;
  spawn?: string;
  look?: AvatarLook;
}

/** À qui revient le geste à un doigt en cours. Décidé quand le doigt se pose. */
type OneFingerTarget = 'none' | 'avatar' | 'camera' | 'recenter';

/**
 * Scène du campus : une carte (parvis, hall, amphithéâtre…) et l'avatar.
 * Un doigt (ou la souris), au zoom maximum (vue de jeu) :
 * - toucher le sol : l'avatar y va en contournant les obstacles ; maintenir : il marche vers le
 *   doigt et le suit, en glissant le long des murs.
 * Un doigt, en vue d'ensemble (zoom inférieur) :
 * - glisser : déplace la carte (mode libre) ; toucher : l'avatar y va.
 * Partout : toucher l'avatar le recentre ; deux doigts glissent et pincent ; boutons + / − et
 * Recentrer en HTML (voir ui/cameraButtons.ts) ; molette sur ordinateur.
 * Portes : les franchir (ou les toucher) mène à une autre carte, avec un fondu ; la scène redémarre
 * sur la nouvelle carte. Certaines portes et endroits (vestiaire, accueil) préviennent l'app
 * (ENTER_BUILDING) au lieu de changer de carte.
 * Cabine d'essayage : pendant que l'app affiche son panneau, gros plan sur l'avatar qui tourne.
 */
export class AvatarScene extends Phaser.Scene {
  private avatar!: Avatar;
  private marker!: Phaser.GameObjects.Arc;
  private gestures!: PointerGestures;
  private cameraController!: CameraController;
  private world!: World;
  /** Points à rejoindre l'un après l'autre (chemin d'un toucher), vide au repos. */
  private path: Point[] = [];
  private oneFinger: OneFingerTarget = 'none';
  /** Porte ou endroit touché : l'avatar y entrera en arrivant, ou null. */
  private pendingTarget: TapTarget | null = null;
  /** Porte dans laquelle se trouve l'avatar : elle ne se déclenche qu'en y entrant. */
  private currentDoor: string | null = null;
  /** Fondu de sortie en cours : plus rien ne bouge. */
  private leaving = false;
  /** Cabine d'essayage ouverte : minuterie qui fait tourner l'avatar, ou null. */
  private dressingTurn: Phaser.Time.TimerEvent | null = null;
  private look: AvatarLook;
  private mapId: string = START.map;
  private spawnId: string = START.spawn;

  /** Carte et arrivée de départ, si l'app en demande d'autres que celles par défaut (START). */
  private readonly start: { map?: string | undefined; spawn?: string | undefined };

  constructor(look: AvatarLook = DEFAULT_LOOK, start: { map?: string | undefined; spawn?: string | undefined } = {}) {
    super('avatar');
    this.look = look;
    this.start = start;
  }

  /** Appelée avant preload, au lancement (data vide) et à chaque scene.restart(data). */
  init(data: AvatarSceneData): void {
    this.mapId = data.map ?? this.start.map ?? START.map;
    const spawns = Object.keys(MAPS[this.mapId]?.spawns ?? {});
    const wanted = data.spawn ?? this.start.spawn;
    this.spawnId = wanted ?? (this.mapId === START.map ? START.spawn : (spawns[0] ?? START.spawn));
    if (data.look) this.look = data.look;
    this.path = [];
    this.pendingTarget = null;
    this.oneFinger = 'none';
    this.leaving = false;
    this.dressingTurn = null;
  }

  // preload : on déclare ce qu'il faut charger ; Phaser charge tout, puis appelle create().
  // Au redémarrage, les textures déjà chargées ne le sont pas une deuxième fois.
  preload(): void {
    preloadAvatarSheets(this);
    for (const place of PLACES) preloadEnvironment(this, place);
  }

  create(): void {
    createAllAvatarAnimations(this);

    const def = MAPS[this.mapId];
    if (!def) throw new Error(`[campus] carte « ${this.mapId} » inconnue`);
    this.world = new World(this, def);
    const spawn = def.spawns[this.spawnId];
    if (!spawn) throw new Error(`[campus] arrivée « ${this.spawnId} » inconnue sur la carte « ${def.id} »`);
    this.avatar = new Avatar(this, spawn.x, spawn.y, this.look);
    this.avatar.idle(spawn.direction);
    this.avatar.setDepth(this.avatar.y);
    this.currentDoor = this.world.doorAt(spawn.x, spawn.y)?.id ?? null;

    // Repère de destination : un cercle au sol, sous les objets et l'avatar
    this.marker = this.add.circle(0, 0, 4).setStrokeStyle(1, 0xffffff).setDepth(0).setVisible(false);

    // La caméra suit l'avatar (mode focus) ; deux doigts la déplacent (mode libre).
    this.cameraController = new CameraController(this, this.avatar, BODY_CENTER, this.world.width, this.world.height);
    this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);

    this.gestures = new PointerGestures(this.input, {
      onPress: (pointer) => this.onPress(pointer),
      onTap: (pointer) => this.onTap(pointer),
      onHoldEnd: (pointer) => this.onHoldEnd(pointer),
      onDragStart: (pointer) => {
        if (this.oneFinger === 'camera') this.cameraController.dragStart(pointer);
      },
      onDragMove: (pointer) => {
        if (this.oneFinger === 'camera') this.cameraController.dragMove(pointer);
      },
      onDragEnd: (pointer) => this.onDragEnd(pointer),
      onCancel: () => this.onCancel(),
      onPinchStart: (a, b) => this.cameraController.pinchStart(a, b),
      onPinchMove: (a, b) => this.cameraController.pinchMove(a, b),
      onPinchEnd: () => this.cameraController.pinchEnd(),
    });

    // Les boutons HTML parlent au jeu par son bus d'événements (game.events), partagé par tout le jeu.
    this.game.events.on(CAMERA_COMMAND, this.onCameraCommand, this);
    this.game.events.on(SET_LOOK, this.onSetLook, this);
    this.game.events.on(DRESSING_START, this.startDressing, this);
    this.game.events.on(DRESSING_END, this.endDressing, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gestures.destroy();
      this.cameraController.destroy();
      this.game.events.off(CAMERA_COMMAND, this.onCameraCommand, this);
      this.game.events.off(SET_LOOK, this.onSetLook, this);
      this.game.events.off(DRESSING_START, this.startDressing, this);
      this.game.events.off(DRESSING_END, this.endDressing, this);
    });

    this.publishPosition();
  }

  /**
   * Appelée à chaque image. delta : millisecondes écoulées depuis l'image précédente.
   * On avance de « vitesse × temps écoulé » : la vitesse reste la même à 30, 60 ou 120 images/s.
   */
  override update(_time: number, delta: number): void {
    this.cameraController.update(delta);
    if (this.dressingTurn || this.leaving) return; // dans la cabine ou en sortant, l'avatar ne bouge pas
    const step = (SPEED * delta) / 1000;
    const held = this.oneFinger === 'avatar' ? this.gestures.heldPointer : null;

    if (held) this.steerTowards(held, step);
    else if (this.path.length > 0) this.followPath(step);
    else return;

    // Profondeur = hauteur des pieds : plus bas à l'écran = dessiné devant (vue de dessus en 3/4)
    this.avatar.setDepth(this.avatar.y);
    this.publishPosition();
    this.checkDoors();
  }

  /**
   * Un doigt se pose : on décide tout de suite à qui revient le geste. Au zoom maximum, le doigt
   * pilote l'avatar ; en vue d'ensemble, il déplace la carte. Ainsi aucun geste n'est ambigu, et
   * l'avatar part sans attendre.
   */
  private onPress(pointer: Phaser.Input.Pointer): void {
    if (this.dressingTurn || this.leaving) {
      this.oneFinger = 'none'; // cabine ouverte : le jeu ignore les gestes, c'est le panneau qui les reçoit
      return;
    }
    this.cameraController.stopInertia();
    const point = this.worldPoint(pointer);
    if (this.isOnAvatar(point.x, point.y)) {
      this.oneFinger = 'recenter';
      this.stop();
      this.cameraController.recenter(); // toucher son avatar revient à la vue de jeu
    } else if (this.cameraController.isOverview) {
      // L'avatar continue vers sa destination pendant qu'on fait glisser la carte
      this.oneFinger = 'camera';
    } else {
      this.oneFinger = 'avatar';
      // Le nouveau geste remplace la destination précédente
      this.path = [];
      this.pendingTarget = null;
      this.marker.setVisible(false);
    }
  }

  private onSetLook(look: AvatarLook): void {
    this.look = look;
    this.avatar.setLook(look);
  }

  private onCameraCommand(command: CameraCommand): void {
    if (command === 'zoom-in') this.cameraController.zoomIn();
    else if (command === 'zoom-out') this.cameraController.zoomOut();
    else this.cameraController.recenter();
  }

  private onTap(pointer: Phaser.Input.Pointer): void {
    if (this.oneFinger === 'avatar' || this.oneFinger === 'camera') this.goTo(pointer);
    this.oneFinger = 'none';
  }

  private onHoldEnd(pointer: Phaser.Input.Pointer): void {
    if (this.oneFinger === 'avatar') this.stop(); // fin du maintien : l'avatar s'arrête où il est
    else if (this.oneFinger === 'camera') this.goTo(pointer); // appui long sans glisser : on y va
    this.oneFinger = 'none';
  }

  private onDragEnd(pointer: Phaser.Input.Pointer): void {
    if (this.oneFinger === 'avatar') this.stop();
    else if (this.oneFinger === 'camera') this.cameraController.dragEnd(pointer);
    this.oneFinger = 'none';
  }

  /** Un deuxième doigt s'est posé : le geste à un doigt s'arrête, la caméra prend le relais. */
  private onCancel(): void {
    if (this.oneFinger === 'avatar') this.stop();
    else if (this.oneFinger === 'camera') this.cameraController.cancelDrag();
    this.oneFinger = 'none';
  }

  /**
   * L'avatar part vers le point du monde sous le pointeur, en contournant les obstacles. Si c'est
   * une porte (tout son dessin compte, pour une cible facile à toucher) ou un endroit comme
   * l'accueil, il y va et y entrera en arrivant.
   */
  private goTo(pointer: Phaser.Input.Pointer): void {
    const point = this.worldPoint(pointer);
    const target = this.world.tapTarget(point.x, point.y) ?? null;
    const path = this.world.nav.findPath({ x: this.avatar.x, y: this.avatar.y }, target?.stand ?? point);
    if (!path) return; // rien d'atteignable par là
    this.path = path;
    this.pendingTarget = target;
    const end = path[path.length - 1];
    if (end) this.marker.setPosition(end.x, end.y - 2).setVisible(true);
    else this.arrive(); // déjà sur place
  }

  /**
   * L'app ouvre la cabine d'essayage : gros plan sur l'avatar dans la zone qu'elle laisse visible,
   * et l'avatar tourne sur lui-même pour montrer sa tenue sous tous les angles.
   */
  private startDressing(area: () => Rect): void {
    if (this.dressingTurn) return;
    this.stop();
    this.oneFinger = 'none';
    this.cameraController.frame(area);
    let turn = 0;
    this.avatar.walk('down');
    this.dressingTurn = this.time.addEvent({
      delay: TURN_STEP_MS,
      loop: true,
      callback: () => {
        turn = (turn + 1) % TURN_AROUND.length;
        this.avatar.walk(TURN_AROUND[turn] ?? 'down');
      },
    });
  }

  /** L'app ferme la cabine : l'avatar ressort face à nous, la caméra revient à la vue de jeu. */
  private endDressing(): void {
    if (!this.dressingTurn) return;
    this.dressingTurn.remove();
    this.dressingTurn = null;
    this.avatar.idle('down');
    this.cameraController.unframe();
  }

  /**
   * Maintien : l'avatar marche vers le doigt. On recalcule chaque image le point du monde sous
   * le doigt, car la caméra bouge avec l'avatar : un doigt immobile à droite de l'écran le fait
   * donc marcher vers la droite tant qu'on reste appuyé.
   */
  private steerTowards(pointer: Phaser.Input.Pointer, step: number): void {
    const point = this.worldPoint(pointer);
    if (this.isOnAvatar(point.x, point.y)) {
      this.avatar.idle(); // le doigt est sur l'avatar : il attend
      return;
    }
    const dx = point.x - this.avatar.x;
    const dy = point.y - (this.avatar.y - BODY_CENTER);
    const distance = Math.hypot(dx, dy);
    // Vecteur unitaire (dx / distance, dy / distance) × longueur du pas, en glissant le long des obstacles
    const to = this.world.nav.move(this.avatar, (dx / distance) * step, (dy / distance) * step);
    if (to.x === this.avatar.x && to.y === this.avatar.y) {
      this.avatar.idle(directionOf(dx, dy)); // bloqué : il regarde vers le doigt sans marcher
      return;
    }
    this.avatar.setPosition(to.x, to.y);
    this.avatar.walk(directionOf(dx, dy));
  }

  /** Toucher : l'avatar rejoint les points du chemin l'un après l'autre, puis s'arrête. */
  private followPath(step: number): void {
    let remaining = step;
    while (remaining > 0) {
      const next = this.path[0];
      if (!next) {
        this.arrive();
        return;
      }
      const dx = next.x - this.avatar.x;
      const dy = next.y - this.avatar.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= remaining) {
        // Point atteint : le reste du pas sert à repartir vers le suivant, sans à-coup
        this.avatar.setPosition(next.x, next.y);
        this.path.shift();
        remaining -= distance;
        continue;
      }
      this.avatar.setPosition(this.avatar.x + (dx / distance) * remaining, this.avatar.y + (dy / distance) * remaining);
      this.avatar.walk(directionOf(dx, dy));
      return;
    }
    if (this.path.length === 0) this.arrive();
  }

  /** Fin d'un chemin : on entre dans la porte ou l'endroit visé, s'il y en a un. */
  private arrive(): void {
    const target = this.pendingTarget;
    this.stop();
    if (target?.door) this.enterDoor(target.door);
    else if (target?.spot) this.enterPlace(target.spot.place);
  }

  /** L'avatar vient d'entrer dans la zone d'une porte (en marchant ou au bout d'un chemin). */
  private checkDoors(): void {
    const door = this.world.doorAt(this.avatar.x, this.avatar.y);
    const id = door?.id ?? null;
    if (id === this.currentDoor) return;
    this.currentDoor = id;
    if (door) this.enterDoor(door);
  }

  private enterDoor(door: Door): void {
    if (door.to) this.leaveTo(door.to.map, door.to.spawn);
    else if (door.place) this.enterPlace(door.place);
  }

  /** Prévient l'app (vestiaire, accueil…) : l'avatar s'arrête face à l'endroit. */
  private enterPlace(place: string): void {
    this.stop();
    this.avatar.idle('up');
    this.game.events.emit(ENTER_BUILDING, place);
  }

  /** Fondu au noir, puis la scène redémarre sur l'autre carte, avec la même apparence. */
  private leaveTo(map: string, spawn: string): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stop();
    this.oneFinger = 'none';
    const camera = this.cameras.main;
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const data: AvatarSceneData = { map, spawn, look: this.look };
      this.scene.restart(data);
    });
    camera.fadeOut(FADE_MS, 0, 0, 0);
  }

  private stop(): void {
    this.path = [];
    this.pendingTarget = null;
    this.marker.setVisible(false);
    this.avatar.idle();
  }

  /** Point du monde sous un pointeur, d'après la position actuelle de la caméra. */
  private worldPoint(pointer: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /**
   * Le point (en coordonnées du monde) est-il sur l'avatar ? La zone de toucher fait au moins
   * 44 px d'écran de côté : quand on dézoome, l'avatar rapetisse à l'écran, pas sa zone de toucher.
   */
  private isOnAvatar(x: number, y: number): boolean {
    const minHalf = TOUCH_TARGET / 2 / this.cameras.main.zoom;
    return (
      Math.abs(x - this.avatar.x) < Math.max(AVATAR_WIDTH / 2, minHalf) &&
      Math.abs(y - (this.avatar.y - BODY_CENTER)) < Math.max(AVATAR_HEIGHT / 2, minHalf)
    );
  }

  /**
   * Le registre (registry) est un espace de données partagé par toutes les scènes du jeu :
   * la scène de debug y lit la position de l'avatar.
   */
  private publishPosition(): void {
    this.registry.set('avatarTile', { x: Math.floor(this.avatar.x / TILE), y: Math.floor((this.avatar.y - 1) / TILE) });
    this.registry.set('map', this.world.def.name);
  }
}

/**
 * Direction la plus proche d'un écart, parmi les 8. L'angle se mesure depuis la droite, dans le
 * sens des aiguilles d'une montre (l'axe y descend à l'écran) ; chaque direction couvre 45°.
 * DIRECTIONS commence au sud (+2 huitièmes) et tourne dans l'autre sens : indice = 2 − huitième.
 */
function directionOf(dx: number, dy: number): Direction {
  const eighth = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // de -4 à 4, 0 = droite, 2 = bas
  return DIRECTIONS[(((2 - eighth) % 8) + 8) % 8] ?? 'down';
}
