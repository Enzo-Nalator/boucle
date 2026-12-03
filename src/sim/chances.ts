import { AMBASSADE, RESSOURCERIE } from './defs';
import { bestLevel } from './support';
import { repairBonus } from './urba';
import type { Actor, World } from './types';

/** Chance qu'un déchet sorte réparable, ressourcerie comprise ; une chance nulle le reste. */
export const repairChance = (w: World, base: number, q?: Actor): number =>
  base > 0 ? Math.min(1, base + RESSOURCERIE.boost * bestLevel(w, 'ressourcerie') + (q ? repairBonus(w, q) : 0)) : 0;

/**
 * Part de la saleté qui reste avec la meilleure ambassade du tri en service (1 sans ambassade) ; dans Trizzycle, part
 * des refus de tri qui reste avec le meilleur centre de sensibilisation.
 */
export function dirtFactor(w: World): number {
  return Math.max(0, 1 - AMBASSADE.cut * bestLevel(w, 'ambassade'));
}
