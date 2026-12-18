// Parvis d'Epitech Lyon, côté rue du Professeur Charles Appleton (Lyon 7e).
// D'après les photos (dossier de références, non suivi) : façade blanche sur un soubassement de
// pierre grise, bandeau bleu marine « CAMPUS LYON » au-dessus du rez-de-chaussée, portes vitrées,
// place piétonne plantée d'arbres devant l'entrée. On ne voit que le bas de la façade (le
// bâtiment continue au-dessus de la carte).
// Inventé : disposition exacte des massifs, des bancs et des arbres, passage piéton.
import { t, type MapDefinition, type Prop } from '../types';
import { glassWindow, line, rows, under } from './decor';

const COLUMNS = 40;
const CENTER = t(20);
/** Bas de la façade (sol du parvis à partir de la rangée 12). */
const FACADE_BOTTOM = t(12);
/** Bornes le long du trottoir, sauf devant le passage piéton et les arbres. */
const BOLLARDS = [1, 5, 7, 9, 11, 15, 24, 28, 30, 32, 34, 38];

/** Arbre dans son bac : la base (bac) occupe trois cases. */
function tree(column: number, row: number): Prop {
  return { object: 'arbre', x: t(column) + 8, y: t(row) + 14, solid: [column - 1, row, 3, 1], shadow: 30 };
}

const plan = [
  ...rows(11, line(['F', COLUMNS])), // façade
  line(['F', 18], [':', 4], ['F', 18]), // bas de la façade, avec l'embrasure des portes
  ...rows(5, line(['d', COLUMNS])),
  ...rows(5, line(['d', 3], ['h', 7], ['d', 20], ['h', 7], ['d', 3])), // massifs de pelouse
  ...rows(4, line(['d', COLUMNS])),
  ...rows(4, line(['a', COLUMNS])), // rue du Professeur Charles Appleton
];

export const parvis: MapDefinition = {
  id: 'parvis',
  name: 'Parvis',
  place: 'epitech-lyon',
  plan,
  wallHeight: 12,
  baseTerrain: 'dalles',
  props: [
    tree(12, 20),
    tree(27, 20),
    tree(3, 24),
    tree(36, 24),
    { object: 'banc', x: t(6) + 8, y: t(23) + 10, solid: under(t(6) + 8, 44, 23) },
    { object: 'banc', x: t(33) + 8, y: t(23) + 10, solid: under(t(33) + 8, 44, 23) },
    { object: 'plante', x: t(16) + 8, y: t(13) - 4, solid: [16, 12, 1, 1] },
    { object: 'plante', x: t(23) + 8, y: t(13) - 4, solid: [23, 12, 1, 1], flipX: true },
  ],
  // Bornes : peintes dans le décor (trop basses pour cacher l'avatar), mais infranchissables
  solids: BOLLARDS.map((column) => [column, 25, 1, 1] as const),
  paint(p) {
    // Étage : rangée de fenêtres au-dessus du bandeau
    for (const cx of [40, 104, 168, 232, 320, 408, 472, 536, 600]) glassWindow(p, cx, 8, 44, 38);
    // Bandeau bleu marine du campus
    p.rect(0, 56, t(COLUMNS), 22, '#1d2b4f');
    p.rect(0, 56, t(COLUMNS), 1, '#3b4f82');
    p.rect(0, 77, t(COLUMNS), 1, '#111a33');
    p.text('CAMPUS LYON', CENTER, 60, '#ffffff', { scale: 2 });
    // Rez-de-chaussée : fenêtres, marquise et portes vitrées
    for (const cx of [56, 120, 456, 520, 584]) glassWindow(p, cx, 96, 40, 66);
    p.object('porte-vitree', CENTER, FACADE_BOTTOM - 16);
    p.rect(CENTER - 38, 86, 76, 5, '#2b303c');
    p.rect(CENTER - 38, 91, 76, 1, '#14171e');
    // Plaque de rue (émail bleu, liseré blanc)
    p.rect(160, 108, 80, 23, '#1f4fa3');
    p.outline(162, 110, 76, 19, '#ffffff');
    p.text('RUE DU PR', 200, 112, '#ffffff');
    p.text('C. APPLETON', 200, 121, '#ffffff');

    // Bornes le long du trottoir
    for (const column of BOLLARDS) {
      const x = t(column) + 8;
      p.ellipse(x, t(25) + 13, 4, 1, 'rgba(0, 0, 0, 0.25)');
      p.rect(x - 2, t(25) + 3, 4, 10, '#3b3f48');
      p.rect(x - 2, t(25) + 3, 4, 1, '#8a909c');
    }
    // Passage piéton
    for (let x = t(17) + 4; x < t(23); x += 12) p.rect(x, t(26) + 4, 6, t(4) - 8, '#e9e9e4');
  },
  doors: [{ id: 'entree', area: [18, 11, 4, 1], to: { map: 'hall', spawn: 'depuis-parvis' }, tap: [17, 5, 6, 7] }],
  spots: [],
  spawns: {
    arrivee: { x: CENTER, y: t(22), direction: 'up' },
    'depuis-hall': { x: CENTER, y: t(14) - 4, direction: 'down' },
  },
};
