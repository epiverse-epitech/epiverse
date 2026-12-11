import Phaser from 'phaser';
import { animationKey, type AvatarState } from './animations';
import { acquireLook, releaseLook } from './compose';
import { AVATAR_SCALE, AVATAR_WIDTH, type Direction } from './layout';
import type { AvatarLook } from './layers';

/**
 * Avatar : un conteneur qui regroupe une ombre et un sprite. Le sprite affiche la tenue composée
 * (corps et vêtements teintés dans une seule texture, voir compose.ts) : les calques ne peuvent
 * pas se décaler les uns des autres à l'écran.
 * On déplace, affiche ou trie le conteneur comme un seul objet ; ses enfants suivent.
 * Sa position (x, y) est celle des pieds : pratique pour le placer sur une tuile et, plus tard,
 * pour dessiner devant ce qui est plus haut à l'écran.
 */
export class Avatar extends Phaser.GameObjects.Container {
  private readonly sprite: Phaser.GameObjects.Sprite;
  /** Texture composée portée en ce moment (libérée au changement de tenue et à la destruction). */
  private texture: string;
  private direction: Direction = 'down';
  // Pas « state » : ce nom est déjà pris par une propriété de tous les objets Phaser.
  private motion: AvatarState = 'idle';

  constructor(scene: Phaser.Scene, x: number, y: number, look: AvatarLook) {
    super(scene, x, y);

    // new … plutôt que scene.add… : l'objet n'est pas posé dans la scène, seulement dans le conteneur.
    this.add(new Phaser.GameObjects.Ellipse(scene, 0, 0, AVATAR_WIDTH + 2, 5, 0x000000, 0.3)); // ombre au sol

    this.texture = acquireLook(scene, look);
    this.sprite = new Phaser.GameObjects.Sprite(scene, 0, 0, this.texture, 'idle/down');
    this.sprite.setScale(AVATAR_SCALE);
    // Coins du sprite calés sur les pixels de l'écran, même au zoom ×2 (par défaut, Phaser ne les
    // arrondit qu'au zoom ×1) : un avatar à mi-pixel garde des pixels de même largeur.
    this.sprite.setVertexRoundMode('fullAuto');
    this.add(this.sprite);

    const game = scene.game;
    this.once(Phaser.GameObjects.Events.DESTROY, () => releaseLook(game, this.texture));

    scene.add.existing(this); // le conteneur, lui, est posé dans la scène
    this.play();
  }

  /** Change de tenue (nouvelle texture composée, ou celle d'un autre avatar de même apparence). */
  setLook(look: AvatarLook): this {
    const previous = this.texture;
    this.texture = acquireLook(this.scene, look);
    this.play();
    releaseLook(this.scene.game, previous); // après : la même tenue n'est pas recomposée
    return this;
  }

  walk(direction: Direction): this {
    if (this.motion === 'walk' && this.direction === direction) return this;
    this.motion = 'walk';
    this.direction = direction;
    return this.play();
  }

  /** Au repos, tourné vers la direction donnée (par défaut : celle où il regardait). */
  idle(direction: Direction = this.direction): this {
    if (this.motion === 'idle' && this.direction === direction) return this;
    this.motion = 'idle';
    this.direction = direction;
    return this.play();
  }

  /** Le point d'ancrage (sous les pieds) vient de chaque image de la texture : rien à faire ici. */
  private play(): this {
    this.sprite.play(animationKey(this.texture, this.motion, this.direction));
    return this;
  }
}
