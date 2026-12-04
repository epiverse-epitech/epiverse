// Calculs de cadrage partagés par la caméra du campus et l'aperçu de création.
import Phaser from 'phaser';
import { AVATAR_HEIGHT, AVATAR_SCALE, AVATAR_WIDTH } from '../avatar/layout';

/** Rectangle en pixels de l'écran (ceux du canvas). */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Position de caméra (scrollX, scrollY) qui place le point du monde (worldX, worldY) sous le
 * point de l'écran (screenX, screenY), au zoom donné. Phaser zoome autour du centre de l'écran :
 * le centre montre le monde en (scroll + taille / 2), et on s'en écarte de (écart à l'écran / zoom).
 */
export function scrollToShow(
  camera: Phaser.Cameras.Scene2D.Camera,
  worldX: number,
  worldY: number,
  screenX: number,
  screenY: number,
  zoom: number,
): { x: number; y: number } {
  return {
    x: worldX - camera.width / 2 - (screenX - camera.width / 2) / zoom,
    y: worldY - camera.height / 2 - (screenY - camera.height / 2) / zoom,
  };
}

/**
 * Plus grand zoom où un avatar tient dans la zone, avec de la marge. Il est arrondi pour qu'un
 * pixel du dessin couvre un nombre entier de pixels de l'écran (zoom × AVATAR_SCALE entier) :
 * sinon certains pixels du personnage seraient plus larges que d'autres.
 */
export function fitAvatarZoom(area: Rect, min: number, max: number): number {
  const step = 1 / AVATAR_SCALE;
  const fit = Math.min(area.width / (AVATAR_WIDTH * 3), area.height / (AVATAR_HEIGHT * 1.8));
  return Phaser.Math.Clamp(Math.floor(fit / step) * step, min, max);
}
