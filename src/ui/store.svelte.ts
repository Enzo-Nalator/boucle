import type { ActorKind } from '../sim/types';
import type { Feature } from '../sim/objectives';
import type { MapId } from '../sim/maps';
import type { NextEvent } from '../modes/director';
import type { Money } from '../sim/metrics';
import type { Note, ObjectiveState } from '../sim/objectives';
import type { Res } from '../sim/types';

export type Tool = 'route' | 'delete' | 'upgrade' | 'renovate' | 'priority' | 'demolish' | `place:${ActorKind}`;

/** Événement `game.events` qui demande à la scène de lancer une partie neuve. */
export const START_EVENT = 'boucle:start';

export const ui = $state({
  screen: 'menu' as 'menu' | 'play' | 'over',
  tool: 'route' as Tool,
  /** Notions cachées par la mission en cours (outil d'amélioration, argent par minute, indice %). */
  hidden: [] as Feature[],
  /** Missions de campagne réussies pendant la session (non gardées d'une session à l'autre). */
  completed: [] as string[],
  /** Panneau « Affichage », à gauche : noms sous les outils, légende du haut, noms des bâtiments sur le plateau. */
  show: { names: true, details: true, buildings: true },
  /** Bâtiments constructibles dans la partie en cours ; null : tous. */
  build: null as ActorKind[] | null,
  /** Matière choisie pour le prochain recycleur ; null : la première sans recycleur. */
  pick: null as Res | null,
  map: 'plaine' as MapId,
  /** `infini`, ou l'identifiant d'une mission de la campagne. */
  scenario: 'infini',
  /** Une décharge existe (sinon les très sales s'entassent). */
  dumped: false,
  /** Message court expliquant un refus (construction sur l'eau, routes superposées…). */
  hint: '',
  paused: false,
  budget: 0,
  money: { recycle: 0, fabricate: 0, repair: 0, upkeep: 0, dump: 0, net: 0 } as Money,
  /** Matières en jeu ; `covered` : un recycleur existe pour elle. */
  materials: [] as { res: Res; covered: boolean }[],
  contamination: 0,
  veryDirty: 0,
  /** Chance qu'un déchet neuf soit réparable, ressourcerie comprise (0 : pas de réparables). */
  repairable: 0,
  /** Jeu choisi au menu : Boucle !, ou Trizzycle (les bacs). */
  game: 'boucle' as 'boucle' | 'trizzycle',
  /** Mode découverte (Réseau infini) : argent infini pour essayer sans compter ; ses records sont à part. */
  discovery: false,
  /** Partie en cours aux règles de Trizzycle. */
  bacs: false,
  /** Trizzycle : bacs en jeu ; `covered` : un bâtiment de sa filière existe. */
  bins: [] as { res: Res; covered: boolean }[],
  /** Urbanisme actif dans la partie, et nombre de quartiers gênés. */
  urbanisme: false,
  annoyed: 0,
  /** Annonce d'une évolution de la partie (nouvelle matière, plus de déchets…). */
  news: '',
  index: 0,
  /** Ce que compte l'indice sur la dernière minute : déchets émis, et recyclés ou réparés. */
  circ: { emit: 0, back: 0 },
  time: 0,
  over: null as null | 'debordement' | 'faillite' | 'victoire',
  /** Prochain événement annoncé dans la bulle du HUD. */
  next: null as NextEvent | null,
  /** Objectifs du palier en cours et leur avancée (vide hors campagne). */
  objectives: [] as ObjectiveState[],
  /** Palier en cours (à partir de 0) et nombre de paliers de la mission. */
  stage: { index: 0, count: 0 },
  /** Fenêtre d'explication ouverte ; le temps est en pause tant qu'elle l'est. */
  popup: null as Note | null,
  best: null as null | { time: number; index: number },
});

/** Infobulle de la barre d'actions (suit le curseur ; voir Tooltip.svelte et tipAction.ts). */
export const tip = $state({ visible: false, title: '', text: '', x: 0, y: 0 });
