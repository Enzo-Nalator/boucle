import { describe, expect, it } from 'vitest';
import { createRun } from '../../src/modes/director';
import { MISSION_1 } from '../../src/scenarios';
import { planRoute } from '../../src/sim/network';
import { applyCommand, createWorld, refusal } from '../../src/sim/world';
import type { World } from '../../src/sim/types';

const G = 20;
const gridWorld = (): World => {
  const w = createWorld(1);
  w.grid = G;
  w.budget = 1e6;
  return w;
};
const onGrid = (v: number) => Math.abs(v / G - Math.round(v / G)) < 1e-9;

describe('grille fine', () => {
  it('un bâtiment s’aimante sur le point de grille le plus proche', () => {
    const w = gridWorld();
    expect(applyCommand(w, { type: 'place', kind: 'tri', x: 447, y: 333 })).toBe(true);
    expect(w.actors[0]).toMatchObject({ x: 440, y: 340 });
  });

  it('deux emprises de 3 × 3 cases ne se chevauchent pas ; côte à côte, ça passe', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 400, y: 400 });
    expect(refusal(w, { type: 'place', kind: 'recycleur', x: 440, y: 400 })).toMatch(/Pas la place/); // 2 cases
    expect(refusal(w, { type: 'place', kind: 'recycleur', x: 440, y: 440 })).toMatch(/Pas la place/); // en coin
    expect(applyCommand(w, { type: 'place', kind: 'recycleur', x: 460, y: 400, res: 'verre' })).toBe(true); // 3 cases
  });

  it('les routes sont droites ou en L, d’une case de large, sur les points de grille', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 200, y: 200 });
    applyCommand(w, { type: 'place', kind: 'decharge', x: 400, y: 320 });
    const [a, b] = w.actors;
    expect(applyCommand(w, { type: 'route', from: a, to: b })).toBe(true);
    for (const r of w.routes)
      for (let i = 1; i < r.points.length; i++) {
        const p = r.points[i - 1],
          q = r.points[i];
        expect(p.x === q.x || p.y === q.y).toBe(true); // pas de diagonale
        expect([p.x, p.y, q.x, q.y].every(onGrid)).toBe(true);
      }
  });

  it('une route ne traverse pas un bâtiment ; un bâtiment ne se pose pas à cheval sur une route', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 200, y: 200 });
    applyCommand(w, { type: 'place', kind: 'decharge', x: 600, y: 200 });
    applyCommand(w, { type: 'place', kind: 'garage', x: 400, y: 200 }); // pile entre les deux
    const [a, b] = w.actors;
    expect(planRoute(w, a, b).error).toBe('Un bâtiment est en travers');
    // une route au sud, puis un bâtiment dont l'emprise la mord sans être centré dessus
    applyCommand(w, { type: 'route', from: a, to: { x: 200, y: 400 } });
    expect(w.routes.length).toBe(0); // départ d'un bâtiment, arrivée dans le vide : refusé
    applyCommand(w, { type: 'place', kind: 'recycleur', x: 200, y: 400, res: 'verre' });
    expect(applyCommand(w, { type: 'route', from: a, to: w.actors[3] })).toBe(true);
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 220, y: 300 })).toMatch(/Une route passe/);
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 200, y: 300 })).toBeNull(); // centré : il s'y raccorde
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 240, y: 300 })).toBeNull(); // à côté : libre
  });

  it('la mission 1 se joue sur la grille fine : tout est aligné dessus', () => {
    const w = createRun(1, MISSION_1).world;
    expect(w.grid).toBe(G);
    expect(w.actors.every(a => onGrid(a.x) && onGrid(a.y))).toBe(true);
    expect(w.routes.every(r => r.points.every(p => onGrid(p.x) && onGrid(p.y)))).toBe(true);
  });

  it('sans grille (réseau infini), le placement reste libre', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    applyCommand(w, { type: 'place', kind: 'tri', x: 447, y: 333 });
    expect(w.actors[0]).toMatchObject({ x: 447, y: 333 });
  });
});
