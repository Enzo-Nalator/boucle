import { describe, expect, it } from 'vitest';
import { createRun } from '../../src/modes/director';
import { trizzycle } from '../../src/scenarios';
import { accepts, processActor } from '../../src/sim/actors';
import { binOf, recyclables } from '../../src/sim/bacs';
import { DT } from '../../src/sim/defs';
import { moneyPerMinute } from '../../src/sim/metrics';
import type { Actor, Packet, Res, World } from '../../src/sim/types';
import { ALL_TOOLS, toolGroups, toolInfo, toolLabel } from '../../src/ui/help';
import { link, place } from '../helpers';

const pk = (res: Res, more: Partial<Packet> = {}): Packet => ({
  id: 0,
  res,
  kind: 'dechet',
  dirt: 0,
  reusable: false,
  repaired: false,
  ...more,
});
const actor = (w: World, id: number): Actor => w.actors.find(a => a.id === id)!;
/** Fait passer `n` paquets de `res` dans le bâtiment et renvoie ce qui en sort. */
function through(w: World, id: number, res: Res, n: number): Packet[] {
  const a = actor(w, id),
    out: Packet[] = [];
  for (let i = 0; i < n; i++) {
    a.queue.push(pk(res));
    a.credit = 1;
    processActor(w, a);
    out.push(...a.out.splice(0));
  }
  return out;
}

describe('Trizzycle : les bacs', () => {
  it('les quartiers remplissent des bacs (jaune, verre, ordures), jamais sales', () => {
    const r = createRun(1, trizzycle('plaine')),
      w = r.world;
    for (let i = 0; i < 60 / DT; i++) r.step([]);
    const q = w.actors.find(a => a.kind === 'quartier')!;
    expect(new Set(q.queue.map(p => p.res))).toEqual(new Set(['jaune', 'verre', 'gris']));
    expect(q.queue.every(p => p.dirt === 0 && !p.reusable)).toBe(true);
    expect(recyclables(w)).toEqual(['papier', 'plastique', 'metal', 'verre']);
  });

  it('chaque bac a sa filière : le jaune au tri seulement, le verre direct au recycleur', () => {
    const w = createRun(1, trizzycle('plaine')).world;
    const tri = actor(w, place(w, 'tri', 300, 300)),
      papier = actor(w, place(w, 'recycleur', 400, 300, 'papier')),
      verre = actor(w, place(w, 'recycleur', 500, 300, 'verre')),
      four = actor(w, place(w, 'incinerateur', 600, 300));
    expect([tri, papier, verre, four].map(a => accepts(a, pk('jaune'), true))).toEqual([true, false, false, false]);
    expect([tri, papier, verre, four].map(a => accepts(a, pk('verre'), true))).toEqual([false, false, true, false]);
    expect([tri, papier, verre, four].map(a => accepts(a, pk('gris'), true))).toEqual([false, false, false, true]);
    expect(accepts(papier, pk('papier'), true)).toBe(true);
    expect(accepts(tri, pk('verre'))).toBe(true); // Boucle ! : le tri prend tout ce qui n'est pas très sale
  });

  it('le tri ouvre le bac jaune : papier, plastique, métal, et des refus que la sensibilisation réduit', () => {
    const w = createRun(1, trizzycle('plaine')).world;
    const tri = place(w, 'tri', 300, 300);
    const out = through(w, tri, 'jaune', 400),
      refus = () => out.filter(p => p.res === 'gris').length / out.length;
    expect(new Set(out.map(p => p.res))).toEqual(new Set(['papier', 'plastique', 'metal', 'gris']));
    const before = refus();
    expect(before).toBeGreaterThan(0.12);
    expect(before).toBeLessThan(0.28);
    link(w, place(w, 'ambassade', 300, 450), tri); // centre de sensibilisation relié, niveau 1 : −25 %
    out.length = 0;
    out.push(...through(w, tri, 'jaune', 400));
    expect(refus()).toBeLessThan(before);
  });

  it('composteur : le bio revient en compost ; déchetterie : réparables, ferraille, ordures', () => {
    const w = createRun(1, trizzycle('plaine')).world;
    const compost = through(w, place(w, 'composteur', 300, 300), 'bio', 3);
    expect(compost.map(p => [p.kind, p.res])).toEqual([
      ['objet', 'bio'],
      ['objet', 'bio'],
      ['objet', 'bio'],
    ]);
    expect(w.totals.recycle).toBe(3);
    const tri = through(w, place(w, 'dechetterie', 400, 300), 'encombrant', 300);
    expect(tri.some(p => p.res === 'encombrant' && p.reusable)).toBe(true);
    expect(tri.some(p => p.res === 'metal' && !p.reusable)).toBe(true);
    expect(tri.some(p => p.res === 'gris')).toBe(true);
  });

  it('un objet rendu retombe dans son bac : un emballage au jaune', () => {
    expect((['papier', 'plastique', 'metal', 'verre', 'bio', 'encombrant'] as Res[]).map(binOf)).toEqual([
      'jaune',
      'jaune',
      'jaune',
      'verre',
      'bio',
      'encombrant',
    ]);
  });

  it('sans centre de tri, le bac jaune bouche le quartier ; la boucle complète tient', () => {
    const play = (withTri: boolean) => {
      const r = createRun(1, { ...trizzycle('plaine'), events: false }), // un seul quartier
        w = r.world,
        q = w.actors.find(a => a.kind === 'quartier')!.id;
      w.budget = 1000;
      const hub = withTri ? place(w, 'tri', 640, 360) : place(w, 'recycleur', 640, 360, 'papier');
      link(w, q, hub);
      for (const [kind, x, y, res] of [
        ['recycleur', 560, 280, 'papier'],
        ['recycleur', 720, 440, 'plastique'],
        ['recycleur', 800, 360, 'metal'],
        ['recycleur', 560, 440, 'verre'],
        ['incinerateur', 720, 280],
        ['fabricant', 480, 360],
      ] as const)
        if (withTri || kind !== 'recycleur' || res !== 'papier') link(w, place(w, kind, x, y, res), hub);
      for (let i = 0; i < 200 / DT && !w.over; i++) r.step([]);
      return w.over;
    };
    expect(play(false)).toBe('debordement');
    expect(play(true)).toBeNull();
  });
});

describe('Trizzycle : la barre et les fiches', () => {
  it('Boucle ! ne montre pas les bâtiments de Trizzycle ; Trizzycle les range dans leur famille', () => {
    const boucle = toolGroups().flatMap(g => g.tools);
    expect(boucle).toEqual(ALL_TOOLS);
    const groups = toolGroups(undefined, [], true);
    expect(groups.find(g => g.name === 'Traitement')!.tools).toEqual(
      expect.arrayContaining(['place:composteur', 'place:dechetterie']),
    );
    expect(groups.find(g => g.name === 'Élimination')!.tools).toEqual(['place:decharge', 'place:incinerateur']);
  });

  it('l’ambassade du tri devient le centre de sensibilisation, et le tri y est indispensable', () => {
    expect([toolLabel('place:ambassade'), toolLabel('place:ambassade', true)]).toEqual([
      'Ambassade',
      'Sensibilisation',
    ]);
    expect(toolInfo('place:ambassade', true, false, true).title).toBe('Placer : centre de sensibilisation');
    expect(toolInfo('place:tri', true, false, true).text).toContain('lui seul ouvre le bac jaune');
  });
});

describe('mode découverte', () => {
  it('argent infini : tout se construit, jamais de faillite, l’argent par minute reste compté', () => {
    const r = createRun(1, { ...trizzycle('plaine'), budget: Infinity, events: false }),
      w = r.world,
      q = w.actors.find(a => a.kind === 'quartier')!.id;
    const tri = place(w, 'tri', 640, 360);
    link(w, q, tri);
    for (const [kind, x, y, res] of [
      ['recycleur', 560, 280, 'papier'],
      ['recycleur', 720, 440, 'plastique'],
      ['recycleur', 800, 360, 'metal'],
      ['recycleur', 560, 440, 'verre'],
      ['incinerateur', 720, 280],
      ['fabricant', 480, 360],
      ['atelier', 400, 200],
    ] as const)
      link(w, place(w, kind, x, y, res), tri);
    expect(w.actors).toHaveLength(9);
    for (let i = 0; i < 120 / DT; i++) r.step([]);
    expect(w.over).toBeNull();
    expect(w.budget).toBe(Infinity);
    expect(moneyPerMinute(w).recycle).toBeGreaterThan(0);
    expect(moneyPerMinute(w).upkeep).toBeLessThan(0);
  });
});
