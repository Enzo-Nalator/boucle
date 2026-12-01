import { describe, expect, it } from 'vitest';
import { createRun } from '../../src/modes/director';
import { MISSION_1 } from '../../src/scenarios';
import { gridProject } from '../../src/sim/cells';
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
const onGrid = (v: number, g = G) => Math.abs(v / g - Math.round(v / g)) < 1e-9;

describe('grille fine', () => {
  it('un bâtiment s’aimante sur le point de grille le plus proche', () => {
    const w = gridWorld();
    expect(applyCommand(w, { type: 'place', kind: 'tri', x: 447, y: 333 })).toBe(true);
    expect(w.actors[0]).toMatchObject({ x: 440, y: 340 });
  });

  it('deux emprises (carrés de 60 px) ne se chevauchent pas ; côte à côte, ça passe', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 400, y: 400 });
    expect(refusal(w, { type: 'place', kind: 'recycleur', x: 440, y: 400 })).toMatch(/Pas la place/); // 40 px
    expect(refusal(w, { type: 'place', kind: 'recycleur', x: 440, y: 440 })).toMatch(/Pas la place/); // en coin
    expect(applyCommand(w, { type: 'place', kind: 'recycleur', x: 460, y: 400, res: 'verre' })).toBe(true); // 60 px
  });

  it('les routes vont droit ou à 45°, d’un point de grille à l’autre', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 200, y: 200 });
    applyCommand(w, { type: 'place', kind: 'decharge', x: 400, y: 320 });
    const [a, b] = w.actors;
    expect(applyCommand(w, { type: 'route', from: a, to: b })).toBe(true);
    const segs = w.routes.flatMap(r => r.points.slice(1).map((q, i) => [r.points[i], q]));
    for (const [p, q] of segs) {
      expect(p.x === q.x || p.y === q.y || Math.abs(q.x - p.x) === Math.abs(q.y - p.y)).toBe(true);
      expect([p.x, p.y, q.x, q.y].every(v => onGrid(v))).toBe(true);
    }
    expect(segs.some(([p, q]) => p.x !== q.x && p.y !== q.y)).toBe(true); // une diagonale, comme Mini Metro
  });

  it('se brancher sur une route en diagonale reste sur la grille', () => {
    const w = gridWorld();
    applyCommand(w, { type: 'place', kind: 'tri', x: 200, y: 200 });
    applyCommand(w, { type: 'place', kind: 'decharge', x: 400, y: 400 });
    const [a, b] = w.actors;
    applyCommand(w, { type: 'route', from: a, to: b }); // une seule diagonale
    applyCommand(w, { type: 'place', kind: 'recycleur', x: 440, y: 200, res: 'verre' });
    // on lâche à côté de la diagonale, hors d'un point de grille de la route : l'accroche y est ramenée
    expect(applyCommand(w, { type: 'route', from: w.actors[2], to: { x: 312, y: 296 } })).toBe(true);
    expect(w.routes.every(r => r.points.every(p => onGrid(p.x) && onGrid(p.y)))).toBe(true);
    expect(w.junctions.every(j => onGrid(j.x) && onGrid(j.y))).toBe(true);
  });

  it('projection sur une diagonale : ramenée sur un point de grille de la route', () => {
    const w = gridWorld(),
      diag = [
        { x: 200, y: 200 },
        { x: 400, y: 400 },
      ];
    // projection exacte de (460, 200) : (330, 330), entre deux points de grille
    expect(gridProject(w, { x: 460, y: 200 }, diag)).toMatchObject({ x: 340, y: 340 });
    expect(gridProject(w, { x: 900, y: 100 }, diag)).toMatchObject({ x: 400, y: 400 }); // borné au bout
  });

  it('ni route sur un bâtiment, ni bâtiment sur ou contre une route', () => {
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
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 200, y: 300 })).toMatch(/Trop près/); // pas sur la route
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 240, y: 300 })).toMatch(/Trop près/); // mordrait la chaussée
    expect(refusal(w, { type: 'place', kind: 'fabricant', x: 260, y: 300 })).toBeNull(); // à côté : libre
  });

  it('la mission 1 se joue sur la grille fine : tout est aligné dessus', () => {
    const w = createRun(1, MISSION_1).world;
    expect(w.grid).toBe(MISSION_1.grid);
    const g = w.grid!;
    expect(w.actors.every(a => onGrid(a.x, g) && onGrid(a.y, g))).toBe(true);
    expect(w.routes.every(r => r.points.every(p => onGrid(p.x, g) && onGrid(p.y, g)))).toBe(true);
  });

  it('sans grille (réseau infini), le placement reste libre', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    applyCommand(w, { type: 'place', kind: 'tri', x: 447, y: 333 });
    expect(w.actors[0]).toMatchObject({ x: 447, y: 333 });
  });
});
