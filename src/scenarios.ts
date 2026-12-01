/** Un scénario n'est que des données : le moteur et les règles sont les mêmes partout. */
import { MAPS, type MapId } from './sim/maps';
import type { ActorKind, Prices, Pt, Res, World } from './sim/types';

export type Scenario = {
  id: string;
  name: string;
  hint: string;
  map: MapId;
  budget: number;
  /** Prix propres au scénario ; ceux du jeu sinon. */
  prices?: Partial<Prices>;
  /** Bâtiments et routes offerts au départ ; `locked` : indestructibles. */
  actors: (Pt & { kind: ActorKind; res?: Res; locked?: boolean })[];
  roads: { points: Pt[]; locked?: boolean }[];
  /** Arrivée des quartiers : au hasard (le premier dès le départ), ou aux emplacements donnés, dans l'ordre. */
  quartiers: 'random' | Pt[];
  /** Grille fine : écart (px) entre deux points d'aimantation ; routes droites ou à 45° ; absente : placement libre. */
  grid?: number;
  /** Condition de réussite ; null : on joue jusqu'à la défaite. */
  goal: null | ((w: World) => boolean);
};

/** Réseau infini : rien au départ, aucune condition de réussite. */
export const infini = (map: MapId): Scenario => ({
  id: 'infini',
  name: MAPS[map].name,
  hint: MAPS[map].hint,
  map,
  budget: MAPS[map].budget,
  actors: [],
  roads: [],
  quartiers: 'random',
  goal: null,
});

// Mission 1, d'après le scénario d'`autman` : positions reprises de sa grille (cases de 80 px).
const at = (c: number, r: number): Pt => ({ x: (c + 0.5) * 80, y: 140 + r * 80 });
const line = (...cells: [number, number][]) => ({ points: cells.map(([c, r]) => at(c, r)) });
const loop = (...cells: [number, number][]) => ({ ...line(...cells), locked: true });

export const MISSION_1: Scenario = {
  id: 'mission1',
  name: 'La boucle à redresser',
  hint: 'Une route en boucle et une base incomplète : à toi de la compléter et de l’agrandir.',
  map: 'plaine',
  budget: 400,
  grid: 10, // essai de la grille fine : les positions ci-dessous tombent sur ses points
  actors: [
    { kind: 'quartier', ...at(1, 3) },
    { kind: 'tri', ...at(4, 0) },
    { kind: 'recycleur', res: 'plastique', ...at(7, 2) },
    { kind: 'fabricant', ...at(14, 1) },
    { kind: 'decharge', ...at(7, 6) },
  ],
  roads: [
    // la boucle principale, indestructible
    loop([2, 1], [13, 1]),
    loop([13, 1], [13, 5]),
    loop([13, 5], [2, 5]),
    loop([2, 5], [2, 1]),
    line([4, 1], [4, 5]), // traverse
    line([1, 3], [2, 3]),
    line([4, 0], [4, 1]),
    line([7, 2], [7, 1]),
    line([14, 1], [13, 1]),
    line([7, 6], [7, 5]),
  ],
  quartiers: [at(15, 2), at(6, 3), at(0, 6), at(10, 3), at(15, 5), at(0, 0)],
  // à définir avec l'équipe
  goal: null,
};

export const CAMPAIGN: Scenario[] = [MISSION_1];
