/** Urbanisme : ce que le voisinage d'un quartier change à ce qu'il jette (voir URBA). */
import { BUREAU, URBA } from './defs';
import { bestLevel } from './support';
import type { Actor, World } from './types';

/** 1 contre le quartier, 0 au bord du rayon et au-delà. */
const near = (q: Actor, a: Actor): number => Math.max(0, 1 - Math.hypot(a.x - q.x, a.y - q.y) / URBA.radius);

/**
 * Gêne du quartier : les bâtiments de traitement et d'élimination proches, pondérés (0 sans urbanisme), réduite par le
 * bureau d'urbanisme.
 */
export function nuisance(w: World, q: Actor): number {
  if (!w.urbanisme) return 0;
  let n = 0;
  for (const a of w.actors) n += (URBA.weight[a.kind] ?? 0) * near(q, a);
  return Math.min(URBA.max, n) * Math.max(0, 1 - BUREAU.cut * bestLevel(w, 'bureau'));
}

/** Bon voisinage du quartier : les réparateurs proches (0 sans urbanisme), renforcé par le bureau d'urbanisme. */
export function neighborly(w: World, q: Actor): number {
  if (!w.urbanisme) return 0;
  let n = 0;
  for (const a of w.actors) if (a.kind === 'reparateur') n += near(q, a);
  return Math.min(URBA.maxRepair, n) * (1 + BUREAU.boost * bestLevel(w, 'bureau'));
}

/** Multiplicateur des déchets jetés par le quartier. */
export const emitFactor = (w: World, q: Actor): number => 1 + URBA.emit * nuisance(w, q);
/** Multiplicateur de ses chances de jeter sale ou très sale. */
export const soilFactor = (w: World, q: Actor): number => 1 + URBA.dirt * nuisance(w, q);
/** Points de chances en plus qu'il jette réparable. */
export const repairBonus = (w: World, q: Actor): number => URBA.repair * neighborly(w, q);
