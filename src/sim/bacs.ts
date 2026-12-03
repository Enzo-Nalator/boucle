/** Trizzycle : les bacs que remplissent les quartiers, et ce qu'en tirent le centre de tri et la déchetterie. */
import { nextRandom } from './rng';
import type { ActorKind, Res, World } from './types';

export const BACS = {
  /** Part de chaque bac dans ce que jette un quartier, parmi les bacs en jeu. */
  share: { jaune: 35, verre: 15, gris: 30, bio: 20, encombrant: 10 } as Partial<Record<Res, number>>,
  /** Contenu du bac jaune, une fois les refus de tri écartés (papier-carton, plastique, métal). */
  jaune: { papier: 45, plastique: 25, metal: 10 } as Partial<Record<Res, number>>,
  /** Part de refus dans le bac jaune au départ (w.contamination) : erreurs de tri, envoyées aux ordures. */
  refus: 0.2,
  /** Déchetterie : part des encombrants réparables (ressourcerie comprise), puis de la ferraille ; le reste aux ordures. */
  reuse: 0.4,
  metal: 0.3,
  /** Gain de l'incinérateur par paquet brûlé (énergie récupérée). */
  burn: 1,
};

/** Bacs qui arrivent au fil de la partie, dans l'ordre. */
export const NEW_BACS: Res[] = ['bio', 'encombrant'];

/** Matières recyclables qui sortent de chaque bac. */
const MATTER: Partial<Record<Res, Res[]>> = {
  jaune: ['papier', 'plastique', 'metal'],
  verre: ['verre'],
  encombrant: ['metal'],
};

/** Bâtiments qui prennent chaque bac tel qu'il sort du quartier. */
export const FILIERE: Partial<Record<Res, ActorKind[]>> = {
  jaune: ['tri'],
  verre: ['recycleur'],
  gris: ['incinerateur', 'decharge'],
  bio: ['composteur'],
  encombrant: ['dechetterie'],
};

/** Tirage pondéré parmi les clés de `table`. */
export function weighted(w: World, table: Partial<Record<Res, number>>): Res {
  const keys = Object.keys(table) as Res[],
    total = keys.reduce((s, k) => s + table[k]!, 0);
  let draw = nextRandom(w) * total;
  for (const k of keys) if ((draw -= table[k]!) < 0) return k;
  return keys[keys.length - 1];
}

/** Bac où finit un objet rendu par le quartier : un emballage repart au jaune, le reste dans son propre bac. */
export const binOf = (res: Res): Res => (res === 'papier' || res === 'plastique' || res === 'metal' ? 'jaune' : res);

/** Matières qu'un recycleur peut traiter : celles en jeu (Boucle !), ou celles qui sortent des bacs en jeu (Trizzycle). */
export function recyclables(w: World): Res[] {
  if (!w.bacs) return w.activeRes;
  return [...new Set(w.activeRes.flatMap(b => MATTER[b] ?? []))];
}
