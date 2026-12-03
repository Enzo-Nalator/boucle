import { describe, expect, it } from 'vitest';
import { DEMOLISH_REFUND, ACTOR_DEFS } from '../../src/sim/defs';
import { applyCommand, createWorld, planRoute, refusal } from '../../src/sim/world';
import { place, link } from '../helpers';
import { BRIDGE_REFUSAL } from '../../src/sim/network';

const rich = (map: 'plaine' | 'riviere' | 'ilots' = 'plaine') => Object.assign(createWorld(1, map), { budget: 1000 });

const at = (x: number, y: number) => ({ x, y });

describe('eau', () => {
  it('interdit de construire dessus et renchérit les ponts', () => {
    const w = rich('riviere');
    expect(applyCommand(w, { type: 'place', kind: 'tri', x: 640, y: 300 })).toBe(false);
    place(w, 'tri', 500, 300);
    place(w, 'tri', 800, 300);
    const plan = planRoute(w, at(500, 300), at(800, 300));
    expect(plan.water).toBeGreaterThanOrEqual(96);
    expect(plan.cost).toBeGreaterThan(50);
  });

  it('un pont est droit, de biais si besoin, et court : un pont trop long est refusé', () => {
    const w = rich('ilots');
    place(w, 'tri', 330, 250);
    place(w, 'tri', 540, 300);
    place(w, 'tri', 330, 90);
    const plan = planRoute(w, at(330, 250), at(540, 300));
    expect(plan.error).toBeNull();
    expect(plan.pieces).toEqual([[at(330, 250), at(540, 300)]]); // tout droit, de biais
    expect(planRoute(w, at(330, 90), at(540, 300)).error).toBe(BRIDGE_REFUSAL.long);
  });

  it('pas de pont sur un pont : une route neuve ne part pas du milieu d’un pont', () => {
    const w = rich('riviere'); // la rivière va de x 590 à 690
    link(w, place(w, 'tri', 500, 300), place(w, 'tri', 800, 300));
    link(w, place(w, 'tri', 500, 420), place(w, 'tri', 800, 420));
    for (const [from, to] of [
      [at(640, 300), at(640, 420)], // d'un pont à l'autre, en pleine rivière
      [at(620, 300), at(800, 420)], // du milieu d'un pont vers l'autre rive
    ])
      expect(planRoute(w, from, to).error).toBe(BRIDGE_REFUSAL.water);
    expect(planRoute(w, at(500, 300), at(800, 420)).error).toBeNull(); // depuis la rive, le pont se fait
  });
});

describe('bords de la carte', () => {
  it('on ne construit pas hors de la carte (l’écran peut en montrer plus)', () => {
    const w = rich();
    expect(refusal(w, { type: 'place', kind: 'tri', x: 640, y: -60 })).toBe('Hors de la carte');
    expect(refusal(w, { type: 'place', kind: 'tri', x: 1400, y: 360 })).toBe('Hors de la carte');
    expect(refusal(w, { type: 'place', kind: 'tri', x: 640, y: 360 })).toBeNull();
  });
});

describe('démolition', () => {
  it('retire le bâtiment et ses routes, rembourse une partie ; pas les quartiers', () => {
    const w = rich();
    const q = place(w, 'quartier', 100, 100),
      t = place(w, 'tri', 300, 100);
    link(w, q, t);
    const before = w.budget;
    expect(applyCommand(w, { type: 'demolish', id: q })).toBe(false);
    expect(applyCommand(w, { type: 'demolish', id: t })).toBe(true);
    expect(w.actors.map(a => a.id)).toEqual([q]);
    expect(w.routes).toEqual([]);
    expect(w.budget).toBeCloseTo(before + ACTOR_DEFS.tri.cost * DEMOLISH_REFUND);
  });
});
