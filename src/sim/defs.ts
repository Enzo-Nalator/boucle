import type { ActorKind, Prices } from './types';

export const DT = 0.05;
export const MIN_ACTOR_DISTANCE = 60;
export const ROUTE_COST_PER_PX = 0.05;
export const ROUTE_SPEED = 120;
/** Supplément par px de route sur l'eau (pont). */
export const BRIDGE_COST_PER_PX = 0.4;
/** Un pont est droit (n'importe quel angle, pas de coude sur l'eau) et ne dépasse pas cette longueur (px). */
export const BRIDGE_MAX = 160;
/** Carrefour (croisement de deux routes) : surcoût à la construction ; camions ralentis près des embranchements. */
export const CROSS_COST = 10,
  CROSS_RADIUS = 28,
  CROSS_SLOW = 0.35;
/** Part du prix récupérée en démolissant un bâtiment. */
export const DEMOLISH_REFUND = 0.5;
export const START_BUDGET = 260;
/** Réutiliser une route existante : poids de son trajet face au prix du neuf, et détour toléré (× le trajet direct). */
export const REUSE_WEIGHT = 0.3,
  MAX_DETOUR = 1.6;
/** Camions en route au maximum entre un même départ et une même arrivée. */
export const TRUCKS_PER_LINK = 8;
/** Coût d'un paquet à la décharge. */
export const DUMP_COST = 0.5;
/** Part des très sales rapportée à celle des sales. */
export const VERY_DIRTY_RATIO = 1 / 3;
/** Temps minimal (s) qu'un paquet passe dans un bâtiment avant d'en repartir, pour qu'on l'y voie. */
export const DWELL = 1.5; // on voit chaque déchet s'arrêter un moment dans chaque bâtiment
/** Garage : par niveau du meilleur garage relié à la route, +25 % de vitesse et +1 paquet par camion. */
export const GARAGE = { speed: 0.25, load: 1 };
/**
 * Ambassade du tri : par niveau de la meilleure ambassade en service et reliée à une route, les quartiers jettent 25 %
 * de déchets sales et très sales en moins (neufs comme rendus).
 */
export const AMBASSADE = { cut: 0.25 };
/** Part des déchets neufs réparables (✚), sans ressourcerie. */
export const REPAIRABLE_SHARE = 0.3;
/**
 * Ressourcerie : par niveau de la meilleure en service et reliée à une route, +15 points de chances qu'un déchet sorte
 * réparable (neuf comme rendu, jusqu'à 100 %), là où il peut l'être.
 */
export const RESSOURCERIE = { boost: 0.15 };
/**
 * Pannes : durée de base (s). Chaque niveau d'un bâtiment au-delà du premier raccourcit ses pannes de 20 % ; chaque
 * niveau du meilleur atelier de maintenance en service et relié à une route, celles de tous les bâtiments de 25 %.
 */
export const OUTAGE = { duration: 20, levelCut: 0.2 };
export const ATELIER = { cut: 0.25 };
/**
 * Urbanisme : dans un rayon de 220 px autour d'un quartier, chaque bâtiment de traitement ou d'élimination le gêne de
 * son poids × (1 − distance / rayon), 3 au plus en tout. Par point de gêne, le quartier jette moitié plus de déchets,
 * et ils ont deux fois plus de chances d'être sales ou très sales. Chaque réparateur dans le rayon compte de la même
 * façon (2 au plus) : par point, +25 points de chances qu'un déchet soit réparable, là où il peut l'être.
 */
/**
 * Bureau d'urbanisme : par niveau du meilleur en service et relié à une route, la gêne des quartiers baisse de 25 % et
 * l'effet des réparateurs voisins grandit de 25 %.
 */
export const BUREAU = { cut: 0.25, boost: 0.25 };
export const URBA: {
  radius: number;
  weight: Partial<Record<ActorKind, number>>;
  emit: number;
  dirt: number;
  max: number;
  repair: number;
  maxRepair: number;
} = {
  radius: 220,
  weight: { tri: 1, recycleur: 1, fabricant: 0.5, decharge: 2, incinerateur: 2, composteur: 0.5, dechetterie: 1 },
  emit: 0.5,
  dirt: 1,
  max: 3,
  repair: 0.25,
  maxRepair: 2,
};
/** Gain par réparation : autant qu'un recyclage suivi d'une fabrication. */
export const REPAIR_REVENUE = 6;
/** Gain par paquet accepté par un recycleur, et par objet sorti d'un fabricant. */
export const RECYCLE_REVENUE = 4;
export const FABRICATE_REVENUE = 2;

/**
 * Familles de bâtiments. Ville : produit les déchets et reçoit les objets ; traitement : transforme ce que les camions
 * apportent ; élimination : enterre ce qui ne se traite pas ; soutien : ne traite rien, aide le réseau à tenir.
 */
export type Category = 'ville' | 'traitement' | 'elimination' | 'soutien';
export const CATEGORY: Record<ActorKind, Category> = {
  quartier: 'ville',
  tri: 'traitement',
  recycleur: 'traitement',
  fabricant: 'traitement',
  reparateur: 'traitement',
  decharge: 'elimination',
  garage: 'soutien',
  ambassade: 'soutien',
  ressourcerie: 'soutien',
  atelier: 'soutien',
  bureau: 'soutien',
  composteur: 'traitement',
  dechetterie: 'traitement',
  incinerateur: 'elimination',
};

// entretien allégé de 20 % quand les déchets se sont mis à s'arrêter plus longtemps dans chaque bâtiment (DWELL)
export const ACTOR_DEFS: Record<ActorKind, { capacity: number; rate: number; cost: number; upkeep: number }> = {
  quartier: { capacity: 12, rate: 0.5, cost: 0, upkeep: 0 },
  tri: { capacity: 10, rate: 1, cost: 40, upkeep: 0.4 },
  recycleur: { capacity: 8, rate: 0.8, cost: 30, upkeep: 0.24 },
  fabricant: { capacity: 8, rate: 1.2, cost: 50, upkeep: 0.24 },
  reparateur: { capacity: 4, rate: 0.3, cost: 60, upkeep: 0.32 },
  decharge: { capacity: 1e9, rate: 10, cost: 25, upkeep: 0 },
  garage: { capacity: 0, rate: 0, cost: 50, upkeep: 0.24 },
  ambassade: { capacity: 0, rate: 0, cost: 45, upkeep: 0.16 },
  ressourcerie: { capacity: 0, rate: 0, cost: 40, upkeep: 0.12 },
  atelier: { capacity: 0, rate: 0, cost: 50, upkeep: 0.2 },
  bureau: { capacity: 0, rate: 0, cost: 55, upkeep: 0.2 },
  // Trizzycle seulement
  composteur: { capacity: 8, rate: 0.8, cost: 35, upkeep: 0.2 },
  dechetterie: { capacity: 8, rate: 1, cost: 45, upkeep: 0.24 },
  incinerateur: { capacity: 12, rate: 2, cost: 60, upkeep: 0.32 },
};

export const PRICES: Prices = {
  recycle: RECYCLE_REVENUE,
  fabricate: FABRICATE_REVENUE,
  repair: REPAIR_REVENUE,
  dump: DUMP_COST,
};
