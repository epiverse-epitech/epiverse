// Hall d'entrée d'Epitech Lyon. Aucune photo trouvée : salle inventée, dans les couleurs du
// campus (murs bleu marine et blancs, bois clair, sol béton). On y trouve l'accueil, un coin
// salon, l'ascenseur et l'escalier vers les étages (pas encore accessibles), le vestiaire (cabine
// d'essayage de l'avatar) et la porte de l'amphithéâtre.
import { t, type MapDefinition } from '../types';
import { framedObject, lift, line, rows } from './decor';

const COLUMNS = 33;
/** Milieu de la salle (colonne 16) : porte de l'amphithéâtre et entrée principale. */
const CENTER = t(16) + 8;

const plan = [
  line(['N', COLUMNS]), // dessus du mur du fond
  ...rows(6, line(['N', 14], ['W', 5], ['N', 14])), // face : bleu marine | blanc autour de la porte | bleu marine
  // Bas de la face, avec les embrasures du vestiaire et de l'amphithéâtre
  line(['N', 4], [':', 3], ['N', 7], ['W', 1], [':', 3], ['W', 1], ['N', 14]),
  ...rows(5, line(['N', 1], ['b', 31], ['N', 1])),
  ...rows(8, line(['N', 1], ['b', 1], ['c', 10], ['b', 20], ['N', 1])), // coin salon en bois
  ...rows(2, line(['N', 1], ['b', 31], ['N', 1])),
  line(['N', 14], ['b', 5], ['N', 14]), // mur de façade, ouvert sur le parvis
];

export const hall: MapDefinition = {
  id: 'hall',
  name: 'Hall',
  place: 'epitech-lyon',
  plan,
  wallHeight: 7,
  baseTerrain: 'beton',
  props: [
    // Escalier vers les étages, qui monte dans le mur du fond
    { object: 'escalier', x: t(27) + 8, y: t(10) - 2, solid: [25, 8, 5, 2] },
    // Accueil
    { object: 'accueil-comptoir', x: t(24) + 8, y: t(16) + 6, solid: [22, 14, 5, 3] },
    // Coin salon
    { object: 'canape', x: t(7), y: t(15) - 2, solid: [5, 13, 4, 2] },
    { object: 'plante', x: t(2) + 8, y: t(14) - 4, solid: [2, 13, 1, 1] },
    { object: 'plante', x: t(11) + 8, y: t(14) - 4, solid: [11, 13, 1, 1], flipX: true },
    // De part et d'autre de l'entrée
    { object: 'plante', x: t(12) + 8, y: t(23) - 4, solid: [12, 22, 1, 1] },
    { object: 'plante', x: t(20) + 8, y: t(23) - 4, solid: [20, 22, 1, 1], flipX: true },
  ],
  paint(p) {
    // Mur du fond (face de y = 16 à y = 128 ; portes posées au fond de leur embrasure, y = 112)
    p.object('porte-amphi', t(5) + 8, t(7));
    p.text('VESTIAIRE', t(5) + 8, 31, '#ffffff');
    framedObject(p, 'fenetre-arbres', t(10) + 8, t(6));
    p.object('porte-amphi', CENTER, t(7));
    p.text('AMPHI', CENTER, 31, '#22335c');
    lift(p, t(21) + 8, t(8));
    // Cage d'escalier : ouverture sombre dans le mur, au-dessus des marches
    p.rect(t(25) + 6, 50, t(5) - 12, t(8) - 50, '#141824');
    p.text('ÉTAGES', t(27) + 8, 36, '#ffffff');
    // Paillasson devant l'entrée
    p.rect(t(14) + 4, t(21) + 2, t(5) - 8, t(2) + 14, '#363a42');
    p.outline(t(14) + 4, t(21) + 2, t(5) - 8, t(2) + 14, '#2a2d33', 2);
  },
  doors: [
    { id: 'amphi', area: [15, 7, 3, 1], to: { map: 'amphi', spawn: 'depuis-hall' }, tap: [15, 2, 3, 6] },
    { id: 'vestiaire', area: [4, 7, 3, 1], place: 'dressing-room', tap: [4, 2, 3, 6] },
    { id: 'sortie', area: [14, 23, 5, 1], to: { map: 'parvis', spawn: 'depuis-hall' } },
  ],
  spots: [{ id: 'accueil', place: 'ecole', tap: [21, 12, 7, 5], stand: { x: t(22), y: t(18) - 4 } }],
  spawns: {
    'depuis-parvis': { x: CENTER, y: t(22) - 4, direction: 'up' },
    'depuis-amphi': { x: CENTER, y: t(10) - 4, direction: 'down' },
  },
};
