import { describe, expect, it } from 'vitest';
import { URBA } from '../../src/sim/defs';
import { step } from '../../src/sim/step';
import { emitFactor, neighborly, nuisance, repairBonus, soilFactor } from '../../src/sim/urba';
import { applyCommand, createWorld } from '../../src/sim/world';
import { link, place } from '../helpers';
import type { World } from '../../src/sim/types';

const at = (w: World, id: number) => w.actors.find(a => a.id === id)!;

describe('urbanisme', () => {
  it('éteint par défaut : rien ne gêne', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    const q = at(w, place(w, 'quartier', 300, 300));
    place(w, 'decharge', 360, 300);
    expect([w.urbanisme, nuisance(w, q), emitFactor(w, q)]).toEqual([false, 0, 1]);
  });

  it('la gêne : poids du bâtiment × proximité, plafonnée ; le réparateur ne gêne pas, il aide', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    w.urbanisme = true;
    const q = at(w, place(w, 'quartier', 300, 300));
    place(w, 'tri', 300 + URBA.radius / 2, 300); // à mi-rayon : 1 × 0,5
    expect(nuisance(w, q)).toBeCloseTo(0.5);
    place(w, 'fabricant', 300, 300 + URBA.radius); // au bord : rien
    place(w, 'reparateur', 300 - URBA.radius / 2, 300);
    expect(nuisance(w, q)).toBeCloseTo(0.5);
    expect(neighborly(w, q)).toBeCloseTo(0.5);
    expect(repairBonus(w, q)).toBeCloseTo(URBA.repair * 0.5);
    place(w, 'decharge', 300, 240); // tout près, poids 2
    place(w, 'decharge', 300, 360);
    expect(nuisance(w, q)).toBe(URBA.max);
    expect([emitFactor(w, q), soilFactor(w, q)]).toEqual([1 + URBA.emit * URBA.max, 1 + URBA.dirt * URBA.max]);
  });

  it('un quartier gêné jette plus, et plus sale ; un réparateur voisin, plus de réparable', () => {
    const count = (setup: (w: World, q: number) => void) => {
      const w = createWorld(1);
      w.budget = 1e6;
      w.urbanisme = true;
      Object.assign(w, { emitRate: 1, contamination: 0.2, veryDirty: 0, repairable: 0.2 });
      const q = place(w, 'quartier', 300, 300);
      setup(w, q);
      const n = { all: 0, dirty: 0, fix: 0 };
      for (let i = 0; i < 2000; i++) {
        step(w, []);
        const a = at(w, q);
        for (const p of a.queue) {
          n.all++;
          if (p.dirt) n.dirty++;
          if (p.reusable) n.fix++;
        }
        a.queue = [];
      }
      return n;
    };
    const calm = count(() => {}),
      annoyed = count(w => place(w, 'decharge', 300, 360)), // 60 px : gêne 2 × (1 − 60/220)
      helped = count(w => place(w, 'reparateur', 300, 360));
    const k = 2 * (1 - 60 / URBA.radius);
    expect(annoyed.all / calm.all).toBeCloseTo(1 + URBA.emit * k, 1);
    expect(annoyed.dirty / annoyed.all).toBeGreaterThan(1.5 * (calm.dirty / calm.all));
    expect(helped.fix / helped.all).toBeGreaterThan(calm.fix / calm.all + 0.1);
  });

  it('bureau d’urbanisme relié : gêne −25 % et bon voisinage +25 % par niveau ; sans route, rien', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    w.urbanisme = true;
    const q = at(w, place(w, 'quartier', 300, 300));
    place(w, 'tri', 300 + URBA.radius / 2, 300);
    place(w, 'reparateur', 300 - URBA.radius / 2, 300);
    const b = place(w, 'bureau', 900, 600);
    expect([nuisance(w, q), neighborly(w, q)]).toEqual([0.5, 0.5]); // pas relié
    link(w, b, q.id);
    expect(nuisance(w, q)).toBeCloseTo(0.5 * 0.75);
    expect(neighborly(w, q)).toBeCloseTo(0.5 * 1.25);
    applyCommand(w, { type: 'upgrade', id: b });
    expect(nuisance(w, q)).toBeCloseTo(0.5 * 0.5);
  });
});
