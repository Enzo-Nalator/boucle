import type { ActorKind, Res } from '../sim/types';

export const BG = '#f4f1ea';
export const INK = 0x2b2f36;
export const GREY = 0x9aa0a6;
export const RES_COLOR: Record<Res, number> = {
  plastique: 0x3ba7ff,
  verre: 0x2fbf8a,
  metal: 0x8a94a6,
  bio: 0xe08a1e,
  papier: 0xd9c84a,
  // bacs de Trizzycle
  jaune: 0xffd000,
  gris: 0x55585f,
  encombrant: 0x9b5de5,
};

/** Direction « ville » : herbe, bitume, pastille de fond et libellé de chaque acteur. */
export const GRASS = 0xcfe8b8;
export const ROAD = 0x8a8f98;
export const ACTOR_BASE: Record<ActorKind, number> = {
  quartier: 0xfde8c8,
  tri: 0xdcd3ff,
  recycleur: 0xe3e6ec,
  fabricant: 0xffe9a8,
  reparateur: 0xffd3d3,
  decharge: 0xd9cfc4,
  garage: 0xd6e4f0,
  ambassade: 0xd4efe4,
  ressourcerie: 0xf6d6ec,
  atelier: 0xffd8a8,
  bureau: 0xcfeef5,
  incinerateur: 0xf3d0c4,
  composteur: 0xdcefc4,
  dechetterie: 0xe6dcf5,
};
export const ACTOR_LABEL: Record<ActorKind, string> = {
  quartier: 'Quartier',
  tri: 'Tri',
  recycleur: 'Recycleur',
  fabricant: 'Fabricant',
  reparateur: 'Réparateur',
  decharge: 'Décharge',
  garage: 'Garage',
  ambassade: 'Ambassade',
  ressourcerie: 'Ressourcerie',
  atelier: 'Maintenance',
  bureau: 'Urbanisme',
  incinerateur: 'Incinérateur',
  composteur: 'Composteur',
  dechetterie: 'Déchetterie',
};
/** Nom sur le plateau et sous l'outil ; dans Trizzycle, l'ambassade du tri devient le centre de sensibilisation. */
export const actorLabel = (kind: ActorKind, bacs = false): string =>
  bacs && kind === 'ambassade' ? 'Sensibilisation' : ACTOR_LABEL[kind];
