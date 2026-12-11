// Cartes du campus, par identifiant, et point de départ du jeu.
// Premier campus : Epitech Lyon (parvis → hall → amphithéâtre). Les étages et les autres écoles
// du bâtiment ne sont pas encore dessinés.
import { amphi } from './epitech-lyon/amphi';
import { hall } from './epitech-lyon/hall';
import { parvis } from './epitech-lyon/parvis';
import type { MapDefinition } from './types';

export const MAPS: Readonly<Record<string, MapDefinition>> = { parvis, hall, amphi };

/** Où l'avatar apparaît au lancement : sur le parvis, face à l'entrée. */
export const START = { map: 'parvis', spawn: 'arrivee' } as const;

/** Lieux (atlas) utilisés par les cartes : à charger avant de construire une carte. */
export const PLACES: readonly string[] = [...new Set(Object.values(MAPS).map((map) => map.place))];
