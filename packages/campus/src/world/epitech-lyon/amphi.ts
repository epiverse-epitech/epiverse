// Amphithéâtre d'Epitech Lyon (300 places dans la réalité ; ici 11 rangées de 16 sièges).
// D'après les photos (dossier de références, non suivi) : scène en bois clair devant un mur bleu
// marine avec l'écran et une colonne de disques des écoles ; mur blanc à gauche avec l'oiseau en
// graffiti ; panneau d'hexagones bleus et rouges à droite ; gradins en bois clair.
// Inventé : nombre de rangées, allées, entrée en haut des gradins côté droit.
// 1 tuile = 16 px ≈ 45 cm (l'avatar mesure 62 px).
import { TILE, t, type MapDefinition, type Prop } from '../types';
import { line, projectionScreen, rows, schoolDiscs, under } from './decor';

const COLUMNS = 35;
/** Rangées de sièges : la première sur la rangée de cases 18, puis une toutes les deux cases. */
const SEAT_ROWS = 11;
const FIRST_SEAT_ROW = 18;
/** Une rangée de 4 sièges mesure 88 px ; 4 côte à côte font un bloc centré dans la salle. */
const SEAT_BLOCK_WIDTH = 88;
const ROOM_CENTER = (COLUMNS * TILE) / 2;
const SEAT_CENTERS = [-1.5, -0.5, 0.5, 1.5].map((k) => ROOM_CENTER + k * SEAT_BLOCK_WIDTH);

const plan = [
  line(['W', COLUMNS]), // dessus du mur du fond
  ...rows(7, line(['W', 9], ['N', 17], ['W', 9])), // face : blanc | bleu marine (scène) | blanc
  ...rows(7, line(['W', 1], ['c', 33], ['W', 1])), // scène en bois
  ...rows(27, line(['W', 1], ['m', 33], ['W', 1])), // moquette : devant de scène, gradins, allée du haut
  line(['W', 29], ['m', 4], ['W', 2]), // mur du bas, ouvert sur le hall
];

const seats: Prop[] = [];
for (let r = 0; r < SEAT_ROWS; r++) {
  const row = FIRST_SEAT_ROW + 2 * r;
  SEAT_CENTERS.forEach((x, i) => {
    seats.push({
      object: 'rangee-sieges',
      x,
      y: t(row) + 13,
      shadow: 0,
      // Toute la rangée est infranchissable ; la rangée de cases au-dessus (pour les jambes) reste libre
      ...(i === 0 ? { solid: under(ROOM_CENTER, SEAT_BLOCK_WIDTH * 4, row) } : {}),
    });
  });
}

export const amphi: MapDefinition = {
  id: 'amphi',
  name: 'Amphithéâtre',
  place: 'epitech-lyon',
  plan,
  wallHeight: 7,
  baseTerrain: 'moquette',
  props: [
    ...seats,
    { object: 'pupitre', x: ROOM_CENTER, y: t(12) + 12, solid: [17, 12, 1, 1] },
    { object: 'plante', x: t(2) + 8, y: t(14) + 12, solid: [2, 14, 1, 1] },
    { object: 'plante', x: t(32) + 8, y: t(14) + 12, solid: [32, 14, 1, 1], flipX: true },
    { object: 'plante', x: t(33) + 8, y: t(41) + 12, solid: [33, 41, 1, 1] },
  ],
  paint(p) {
    // Mur du fond (face de y = 16 à y = 128)
    p.object('fresque-oiseau', t(5), 116);
    projectionScreen(p, ROOM_CENTER, 28, 144, 78);
    schoolDiscs(p, t(25) - 8, 30);
    p.object('panneau-hexagones', t(30), 110);
    // Bandeau lumineux en haut du mur bleu
    p.rect(t(9), 18, t(17), 1, '#7fb4ff');

    // Devant de la scène : contremarche sombre et nez de marche éclairé
    p.rect(t(1), t(15), t(33), 4, '#6e4526');
    p.rect(t(1), t(15), t(33), 1, '#c88d4e');
    // Gradins : un nez de marche toutes les deux rangées, jusqu'à l'allée du haut
    for (let r = 0; r <= SEAT_ROWS; r++) {
      const y = t(FIRST_SEAT_ROW - 1 + 2 * r);
      p.rect(t(1), y, t(33), 1, '#686c74');
      p.rect(t(1), y + 1, t(33), 1, '#26282d');
    }
    // Bandes lumineuses au sol le long des allées (LED des photos)
    for (let y = t(FIRST_SEAT_ROW - 1); y < t(FIRST_SEAT_ROW - 1 + 2 * SEAT_ROWS); y += 8) {
      p.rect(t(1) + 2, y + 3, 1, 3, '#9fd3f0');
      p.rect(t(34) - 3, y + 3, 1, 3, '#9fd3f0');
    }
  },
  doors: [{ id: 'sortie', area: [29, 42, 4, 1], to: { map: 'hall', spawn: 'depuis-amphi' } }],
  spots: [],
  spawns: {
    'depuis-hall': { x: t(31), y: t(41) - 4, direction: 'up' },
  },
};
