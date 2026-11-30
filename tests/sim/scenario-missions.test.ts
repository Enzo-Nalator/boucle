import { describe, expect, it } from 'vitest';
import { createRun } from '../../src/modes/director';
import { CAMPAIGN, infini, MISSION_1 } from '../../src/scenarios';
import { distancesTo } from '../../src/sim/network';
import { applyCommand, refusal } from '../../src/sim/world';
import { DT } from '../../src/sim/defs';

describe('scénarios', () => {
  it('mission 1 : budget intact, base posée et entièrement reliée', () => {
    const { world: w } = createRun(1, MISSION_1);
    expect(w.budget).toBe(400);
    expect(w.actors.map(a => a.kind)).toEqual(['quartier', 'tri', 'recycleur', 'fabricant', 'decharge']);
    const [q, ...others] = w.actors;
    for (const a of others) expect(distancesTo(w, a.id).has(q.id)).toBe(true);
  });
  it('la boucle est indestructible, les raccords ne le sont pas', () => {
    const { world: w } = createRun(1, MISSION_1);
    const locked = w.routes.filter(r => r.locked),
      free = w.routes.filter(r => !r.locked);
    expect(locked.length).toBeGreaterThanOrEqual(4);
    for (const r of locked) {
      expect(refusal(w, { type: 'removeRoute', id: r.id })).toMatch(/ne peut pas/);
      expect(applyCommand(w, { type: 'removeRoute', id: r.id })).toBe(false);
    }
    for (const a of [...w.actors]) if (a.kind !== 'quartier') applyCommand(w, { type: 'demolish', id: a.id });
    expect(w.routes.filter(r => r.locked).length).toBeGreaterThan(0);
    expect(free.length).toBeGreaterThan(0);
  });
  it('un bâtiment verrouillé ne se démolit pas', () => {
    const s = { ...MISSION_1, actors: MISSION_1.actors.map(a => ({ ...a, locked: a.kind === 'tri' })) };
    const { world: w } = createRun(1, s);
    expect(applyCommand(w, { type: 'demolish', id: w.actors.find(a => a.kind === 'tri')!.id })).toBe(false);
  });
  it('les quartiers arrivent aux emplacements prévus, dans l’ordre', () => {
    const run = createRun(1, MISSION_1);
    for (let i = 0; i < 61 / DT; i++) run.step([]);
    const q = run.world.actors.filter(a => a.kind === 'quartier');
    expect(q).toHaveLength(2);
    expect({ x: q[1].x, y: q[1].y }).toEqual((MISSION_1.quartiers as { x: number; y: number }[])[0]);
  });
  it('mission 1 sans condition pour l’instant ; une condition remplie fait gagner', () => {
    expect(CAMPAIGN.every(s => s.goal === null)).toBe(true);
    const run = createRun(1, { ...MISSION_1, goal: w => w.time >= 1 });
    for (let i = 0; i < 2 / DT; i++) run.step([]);
    expect(run.world.over).toBe('victoire');
  });
  it('prix propres au scénario', () => {
    const { world: w } = createRun(1, { ...infini('plaine'), prices: { dump: 3 } });
    expect(w.prices).toMatchObject({ dump: 3, recycle: 4 });
  });
});
