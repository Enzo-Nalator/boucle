import { ACTOR_DEFS, RECYCLE_REVENUE } from '../../src/sim/defs';
import { describe, it, expect } from 'vitest';
import { createWorld } from '../../src/sim/world';
import { accepts, processActor } from '../../src/sim/actors';
import { run, place, link } from '../helpers';
import type { Packet, Res } from '../../src/sim/types';

let id = 1000;
const pk = (dirt: 0 | 1 | 2 = 0, res: Res = 'plastique'): Packet => ({
  id: id++,
  res,
  kind: 'dechet',
  dirt,
  reusable: false,
  repaired: false,
});

describe('actors', () => {
  it('recycleur : 5 propres ⇒ 5 × RECYCLE_REVENUE et 5 matières', () => {
    const w = createWorld(1);
    const r = place(w, 'recycleur', 0, 0, 'plastique');
    const a = w.actors.find(x => x.id === r)!;
    const b0 = w.budget;
    a.queue.push(...[0, 1, 2, 3, 4].map(() => pk()));
    run(w, 10);
    expect(w.budget - b0).toBeCloseTo(5 * RECYCLE_REVENUE - ACTOR_DEFS.recycleur.upkeep * 10, 1); // gain moins entretien
    expect(a.out.filter(p => p.kind === 'matiere' && !p.dirt && p.res === 'plastique')).toHaveLength(5);
  });

  it('recycleur : un déchet sale est recyclé mais rapporte moitié moins', () => {
    const w = createWorld(1);
    const r = place(w, 'recycleur', 0, 0, 'plastique');
    const a = w.actors.find(x => x.id === r)!;
    const b0 = w.budget;
    a.queue.push(pk(1), pk(1));
    run(w, 10);
    expect(w.budget - b0).toBeCloseTo(RECYCLE_REVENUE - ACTOR_DEFS.recycleur.upkeep * 10, 1); // 2 × moitié, moins l’entretien
    expect(a.out.filter(p => p.kind === 'matiere' && p.dirt === 0)).toHaveLength(2);
  });

  it('les très sales ne sont acceptés que par la décharge', () => {
    const w = createWorld(1);
    place(w, 'recycleur', 0, 0, 'plastique');
    place(w, 'tri', 200, 0);
    place(w, 'decharge', 400, 0);
    expect(w.actors.map(a => accepts(a, pk(2)))).toEqual([false, false, true]);
    expect(accepts(w.actors[2], pk(0))).toBe(false);
  });

  it('décharge : 4 paquets ⇒ −2 €', () => {
    const w = createWorld(1);
    const d = place(w, 'decharge', 0, 0);
    const a = w.actors.find(x => x.id === d)!;
    const b0 = w.budget;
    a.queue.push(pk(2), pk(2), pk(2), pk(2));
    for (let i = 0; i < 20; i++) processActor(w, a);
    expect(w.budget - b0).toBe(-2);
    expect(a.queue).toHaveLength(0);
  });

  function objetToQuartier(repaired: boolean) {
    const w = createWorld(1);
    w.emitRate = 0;
    const f = place(w, 'fabricant', 0, 0),
      q = place(w, 'quartier', 100, 0);
    const rid = link(w, f, q);
    const qa = w.actors.find(x => x.id === q)!;
    w.trucks.push({
      load: [{ id: id++, res: 'verre', kind: 'objet', dirt: 0, reusable: false, repaired }],
      from: f,
      to: q,
      road: rid,
      d: 100,
      dir: 1,
    });
    return { w, qa };
  }

  it('quartier : objet ⇒ déchet de retour après 60 s', () => {
    const { w, qa } = objetToQuartier(false);
    run(w, 59);
    expect(qa.queue).toHaveLength(0);
    run(w, 3);
    expect(qa.queue).toHaveLength(1);
    expect(qa.queue[0]).toMatchObject({ kind: 'dechet', res: 'verre', reusable: true, dirt: 0 });
  });

  it('quartier : saleté réglable à part pour l’objet rendu et pour le neuf ; sans réparables, rien ne l’est', () => {
    const { w, qa } = objetToQuartier(false);
    Object.assign(w, {
      contamination: 0,
      veryDirty: 1,
      returnDirty: 1,
      returnVeryDirty: 0,
      repairable: 0,
      returnRepairable: 0,
    });
    run(w, 62);
    expect(qa.queue).toHaveLength(1);
    expect(qa.queue[0]).toMatchObject({ dirt: 1, reusable: false }); // rendu : sale
    w.emitRate = 2;
    run(w, 3);
    const fresh = qa.queue.slice(1);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every(p => p.dirt === 2 && !p.reusable)).toBe(true); // neuf : directement très sale
  });

  it('quartier : objet réparé ⇒ retour à t ≥ 120 s', () => {
    const { w, qa } = objetToQuartier(true);
    run(w, 100);
    expect(qa.queue).toHaveLength(0);
    run(w, 25);
    expect(qa.queue).toHaveLength(1);
  });
});
