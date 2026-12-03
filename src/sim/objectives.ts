/**
 * Objectifs de mission : de simples données, que le moteur sait mesurer. Ils vont par paliers : quand tous ceux d'un
 * palier sont atteints, le suivant s'ouvre ; la mission est gagnée au bout du dernier.
 */
import { distToPolyline } from './geo';
import { circularityIndex, moneyPerMinute } from './metrics';
import { distancesTo } from './network';
import { URBA } from './defs';
import { nuisance } from './urba';
import type { ActorKind, Pt, Res, Settings, Tally, World } from './types';

/** Fenêtre d'explication : le temps est en pause tant qu'elle est ouverte. */
export type Note = { title: string; text: string };

/**
 * `earn` : gagner `amount` € au total (recyclage, fabrication, réparation ; sans compter les dépenses) ;
 * `build` : avoir `count` bâtiments (1 par défaut) de ce type, de cette matière si `res` ; `link` : avoir, pour chaque
 * type, un bâtiment relié par la route à un quartier ; `count` : avoir recyclé, fabriqué, réparé, jeté ou lavé
 * `amount` paquets depuis le début, de cette matière si `res` ; `survive` : tenir `seconds` depuis l'ouverture du
 * palier ; `upgrade` : avoir un bâtiment de ce type (n'importe lequel si absent) au moins au niveau `level` (2 par
 * défaut) ; `any` : l'un des objectifs de `of` ; `rate` : gagner au moins `amount` € par minute (gains moins entretien) ;
 * `atMost` : n'avoir pas plus de `count` bâtiments de ce type ; `cleared` : plus aucune route sur les points `at` ;
 * `tool` : avoir choisi cet outil dans la barre ; `index` : atteindre `percent` % de circularité (dernière minute) ; `calm` (urbanisme) : plus aucun quartier gêné ; `near` : avoir un
 * bâtiment de ce type dans la zone d'un quartier. `text` remplace l'intitulé par défaut ; `done` s'affiche quand l'objectif est atteint ; `bonus` :
 * facultatif, il ne retient ni le palier ni la mission ; `after` : il n'apparaît (et ne compte) que `after` secondes
 * après l'ouverture du palier.
 */
export type Objective = (
  | { type: 'earn'; amount: number }
  | { type: 'build'; kind: ActorKind; res?: Res; count?: number }
  | { type: 'link'; kinds: ActorKind[] }
  | { type: 'count'; what: Tally; amount: number; res?: Res }
  | { type: 'survive'; seconds: number }
  | { type: 'upgrade'; kind?: ActorKind; level?: number }
  | { type: 'any'; of: Objective[] }
  | { type: 'rate'; amount: number }
  | { type: 'atMost'; kind: ActorKind; count: number }
  | { type: 'cleared'; at: Pt[] }
  | { type: 'tool'; tool: string }
  | { type: 'index'; percent: number }
  | { type: 'calm' }
  | { type: 'near'; kind: ActorKind }
) & { text?: string; done?: Note; bonus?: boolean; after?: number };

/**
 * Événement daté d'un palier : `at` secondes après son ouverture ; `note` s'affiche à ce moment-là ; sans `kind`,
 * ce n'est qu'une fenêtre ; `factor` : pour `emission`, le multiplicateur des déchets émis (celui du cycle sinon) ;
 * `count` et `duration` : pour `panne`, combien de bâtiments tombent en panne, et pour combien de secondes (avant
 * réductions ; 20 sinon).
 */
export type StageEvent = {
  at: number;
  kind?: 'quartier' | 'matiere' | 'contamination' | 'emission' | 'panne';
  factor?: number;
  count?: number;
  duration?: number;
  note?: Note;
};

/**
 * Notions qu'une mission peut cacher : l'argent (budget, prix, gains), l'outil d'amélioration, l'argent par minute,
 * l'indice de circularité (%).
 */
export type Feature = 'money' | 'upgrade' | 'rate' | 'index';

/**
 * Un palier : ses fenêtres d'ouverture, puis ses objectifs ; `show` dévoile des notions cachées par la mission ; `set` change le monde quand il s'ouvre ; `events`
 * arrivent à leur heure tant qu'il dure.
 */
export type Stage = {
  intro: Note[];
  objectives: Objective[];
  set?: Settings;
  events?: StageEvent[];
  show?: Feature[];
};

export type ObjectiveState = {
  text: string;
  value: number;
  target: number;
  unit: string;
  done: boolean;
  bonus: boolean;
};

const NAME: Record<ActorKind, string> = {
  quartier: 'un quartier',
  tri: 'un centre de tri',
  recycleur: 'un recycleur',
  fabricant: 'un fabricant',
  reparateur: 'un réparateur',
  decharge: 'une décharge',
  garage: 'un garage',
  ambassade: 'une ambassade du tri',
  ressourcerie: 'une ressourcerie',
  atelier: 'un atelier de maintenance',
  bureau: 'un bureau d’urbanisme',
  incinerateur: 'un incinérateur',
  composteur: 'un composteur',
  dechetterie: 'une déchetterie',
};

const RES_LABEL: Record<Res, string> = {
  plastique: 'plastique',
  verre: 'verre',
  metal: 'métal',
  bio: 'bio',
  papier: 'papier',
  jaune: 'bac jaune',
  gris: 'ordures',
  encombrant: 'encombrants',
};
const of = (res?: Res) => (res ? ` de ${RES_LABEL[res]}` : '');

const plural = (n: number) => (n > 1 ? 's' : '');
const COUNTED: Record<Tally, (n: number) => string> = {
  recycle: n => `Recycler ${n} déchet${plural(n)}`,
  fabricate: n => `Fabriquer ${n} objet${plural(n)}`,
  repair: n => `Réparer ${n} objet${plural(n)}`,
  dump: n => `Jeter ${n} déchet${plural(n)} très sale${plural(n)}`,
  clean: n => `Nettoyer ${n} déchet${plural(n)} sale${plural(n)}`,
};

/** Ce que demande l'objectif, en clair. */
export const objectiveText = (o: Objective): string => {
  if (o.text) return o.text;
  switch (o.type) {
    case 'earn':
      return `Gagner ${o.amount} €`;
    case 'build':
      return `Construire ${NAME[o.kind]}${of(o.res)}`;
    case 'link':
      return `Relier ${o.kinds.map(k => NAME[k]).join(' et ')} à la route`;
    case 'count':
      return COUNTED[o.what](o.amount) + of(o.res);
    case 'upgrade':
      return `Améliorer ${o.kind ? NAME[o.kind] : 'un bâtiment'}${(o.level ?? 2) > 2 ? ` au niveau ${o.level}` : ''}`;
    case 'rate':
      return `Dépasser ${o.amount} € par minute`;
    case 'atMost':
      return o.count === 1 ? `N’avoir qu’${NAME[o.kind]}` : `N’avoir pas plus de ${o.count} × ${NAME[o.kind]}`;
    case 'cleared':
      return `Détruire ${o.at.length} route${plural(o.at.length)} inutile${plural(o.at.length)}`;
    case 'tool':
      return 'Choisir un outil dans la barre';
    case 'index':
      return `Atteindre ${o.percent} % de circularité`;
    case 'calm':
      return 'Plus aucun quartier gêné';
    case 'near':
      return `Placer ${NAME[o.kind]} près d’un quartier`;
    case 'any':
      return o.of.map(objectiveText).join(' ou ');
    case 'survive':
      return o.seconds % 60 ? `Tenir ${o.seconds} s` : `Tenir ${o.seconds / 60} minute${plural(o.seconds / 60)}`;
  }
};

/** Le bâtiment a est-il relié par la route à un quartier ? */
const linked = (w: World, id: number): boolean =>
  w.actors.some(q => q.kind === 'quartier' && distancesTo(w, id).has(q.id));

/** Où en est le joueur ; `start` : heure d'ouverture du palier ; `used` : outils déjà choisis dans la barre. */
export function measure(w: World, o: Objective, start = 0, used: ReadonlySet<string> = new Set()): ObjectiveState {
  const state = (value: number, target: number, unit = '') => ({
    text: objectiveText(o),
    value: Math.max(0, Math.min(value, target)),
    target,
    unit,
    done: value >= target,
    bonus: !!o.bonus,
  });
  switch (o.type) {
    case 'earn':
      return state(w.earned, o.amount, '€');
    case 'build':
      return state(w.actors.filter(a => a.kind === o.kind && (!o.res || a.res === o.res)).length, o.count ?? 1);
    case 'link':
      return state(o.kinds.filter(k => w.actors.some(a => a.kind === k && linked(w, a.id))).length, o.kinds.length);
    case 'count':
      return state(o.res ? (w.byRes[o.res]?.[o.what] ?? 0) : w.totals[o.what], o.amount);
    case 'survive':
      return state(w.time - start, o.seconds, 's');
    case 'upgrade': {
      const level = Math.max(
        1,
        ...w.actors.filter(a => (o.kind ? a.kind === o.kind : a.kind !== 'quartier')).map(a => a.level),
      );
      return state(level - 1, (o.level ?? 2) - 1);
    }
    case 'rate':
      return state(moneyPerMinute(w).net, o.amount, '€/min');
    case 'atMost':
      return state(w.actors.filter(a => a.kind === o.kind).length <= o.count ? 1 : 0, 1);
    case 'cleared':
      return state(o.at.filter(p => !w.routes.some(r => distToPolyline(p, r.points) < 12)).length, o.at.length);
    case 'any': // atteint ou pas : les choix n'ont pas la même mesure
      return state(o.of.some(x => measure(w, x, start, used).done) ? 1 : 0, 1);
    case 'tool':
      return state(used.has(o.tool) ? 1 : 0, 1);
    case 'index':
      return state(Math.round(100 * circularityIndex(w)), o.percent, '%');
    case 'calm': {
      const qs = w.actors.filter(a => a.kind === 'quartier');
      return state(qs.filter(q => nuisance(w, q) <= 0.01).length, qs.length); // quartiers tranquilles sur le total
    }
    case 'near': {
      const qs = w.actors.filter(a => a.kind === 'quartier');
      const close = w.actors.some(
        a => a.kind === o.kind && qs.some(q => Math.hypot(a.x - q.x, a.y - q.y) < URBA.radius),
      );
      return state(close ? 1 : 0, 1);
    }
  }
}
