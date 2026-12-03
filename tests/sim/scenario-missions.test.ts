import { describe, expect, it } from 'vitest';
import { createRun } from '../../src/modes/director';
import {
  CAMPAIGN,
  infini,
  MISSION_1,
  MISSION_2,
  MISSION_3,
  MISSION_4,
  MISSION_5,
  MISSION_6,
  MISSION_7,
  MISSION_8,
  type Scenario,
} from '../../src/scenarios';
import { distToPolyline } from '../../src/sim/geo';
import { neighborly, nuisance } from '../../src/sim/urba';
import { distancesTo } from '../../src/sim/network';
import { applyCommand, refusal } from '../../src/sim/world';
import { DT } from '../../src/sim/defs';

const run = (r: ReturnType<typeof createRun>, seconds: number) => {
  for (let i = 0; i < seconds / DT && !r.world.over; i++) r.step([]);
};
/** Laisse tourner jusqu'à ce que `ok` soit vrai (ou la partie finie), 10 min au plus. */
const until = (r: ReturnType<typeof createRun>, ok: () => boolean) => {
  for (let i = 0; i < 600 / DT && !ok() && !r.world.over; i++) r.step([]);
};

describe('mission 1 : le tutoriel', () => {
  it('une boucle verrouillée, un quartier et un centre de tri reliés ; plastique propre seulement', () => {
    const { world: w } = createRun(1, MISSION_1);
    expect(w.actors.map(a => a.kind)).toEqual(['quartier', 'tri']);
    const [q, t] = w.actors;
    expect(distancesTo(w, t.id).has(q.id)).toBe(true);
    expect(w.activeRes).toEqual(['plastique']);
    expect([w.contamination, w.veryDirty, w.returnDirty, w.returnVeryDirty]).toEqual([0, 0, 0, 0]);
    expect([w.repairable, w.returnRepairable]).toEqual([0, 0]);
    expect(MISSION_1.build).toEqual(['recycleur', 'fabricant', 'decharge', 'ambassade']);
    expect(createRun(1, MISSION_1).hidden()).toEqual(['money', 'upgrade', 'rate', 'index']); // présentés en mission 3
    expect(w.budget).toBe(Infinity); // pas d'argent : rien ne se paie, pas de faillite
    expect(
      w.routes.some(r => r.points.some((p, i) => i && p.x !== r.points[i - 1].x && p.y !== r.points[i - 1].y)),
    ).toBe(true); // des pans à 45°
    for (const r of w.routes) expect(refusal(w, { type: 'removeRoute', id: r.id })).toMatch(/ne peut pas/);
    expect(applyCommand(w, { type: 'demolish', id: t.id })).toBe(false);
  });

  it('pas d’événements : ni quartier, ni matière, ni saleté, ni panne ; aucune bulle annoncée', () => {
    const r = createRun(1, MISSION_1);
    expect(r.nextEvent()).toBeNull();
    r.world.budget = 1e6;
    applyCommand(r.world, { type: 'place', kind: 'recycleur', x: 600, y: 400, res: 'plastique' }); // pour durer
    run(r, 400);
    const w = r.world;
    expect(w.actors.filter(a => a.kind === 'quartier')).toHaveLength(1);
    expect(w.activeRes).toEqual(['plastique']);
    expect([w.contamination, w.veryDirty, w.emitRate]).toEqual([0, 0, MISSION_1.set!.emitRate]);
    expect(w.actors.every(a => a.offlineUntil === 0)).toBe(true);
  });

  it('trois paliers : recycler, fabriquer, puis la saleté ; chaque étape s’explique, puis victoire', () => {
    const r = createRun(1, MISSION_1),
      w = r.world;
    const titles = () => r.notes().map(n => n.title),
      texts = () => r.objectives().map(o => o.text),
      find = (k: string) => w.actors.find(a => a.kind === k)!,
      packets = () => [
        ...w.actors.flatMap(a => [...a.queue, ...a.out, ...a.returns.map(x => x.packet)]),
        ...w.trucks.flatMap(t => t.load),
      ];
    expect(titles()).toEqual(['Bienvenue !', 'Étape 1 : la barre d’outils']);
    expect(r.stage()).toEqual({ index: 0, count: 3 });
    expect(texts()).toEqual([
      'Choisir le recycleur dans la barre',
      'Le poser sur la carte',
      'Le relier à la boucle',
      'Recycler 5 déchets',
    ]);

    r.use('place:fabricant'); // un autre outil ne compte pas
    r.step([]);
    expect(r.objectives()[0].done).toBe(false);
    r.use('place:recycleur'); // la barre signale l'outil choisi
    r.step([{ type: 'place', kind: 'recycleur', x: 600, y: 400, res: 'plastique' }]);
    expect(r.objectives()[0].done).toBe(true);
    r.step([{ type: 'route', from: find('recycleur'), to: { x: 600, y: 550 } }]);
    expect(titles()).toEqual(['Recycleur posé', 'Recycleur relié']);
    until(r, () => r.stage().index === 1);
    expect(w.totals.recycle).toBe(5);
    expect(titles()).toEqual(['Étape 2 : fabriquer des objets']);
    expect(texts()).toEqual(['Placer un fabricant', 'Relier le fabricant à la boucle', 'Fabriquer 10 objets']);

    r.step([{ type: 'place', kind: 'fabricant', x: 750, y: 400 }]);
    r.step([{ type: 'route', from: find('fabricant'), to: { x: 750, y: 550 } }]);
    expect(titles()).toEqual(['Fabricant posé', 'La boucle est bouclée !']);
    until(r, () => r.stage().index === 2);
    expect(w.totals.fabricate).toBe(10);
    expect(packets().some(p => p.dirt)).toBe(false); // pas de saleté avant l'étape 3
    expect(titles()).toEqual(['Étape 3 : les déchets sales']); // une fenêtre à la fois
    expect([w.contamination, w.veryDirty, w.returnDirty, w.returnVeryDirty, w.dirtEvery]).toEqual([
      0.3, 0.1, 0.3, 0.1, 20,
    ]);
    expect(texts()).toEqual(['Jeter 1 déchet très sale', 'Nettoyer 3 déchets sales']);

    const t3 = w.time,
      later: string[] = [];
    r.step([{ type: 'place', kind: 'decharge', x: 450, y: 400 }]);
    r.step([{ type: 'route', from: find('decharge'), to: { x: 450, y: 550 } }]);
    until(r, () => w.time - t3 >= 30);
    later.push(...titles());
    expect(later).toContain('Les bâtiments de soutien'); // à 30 s, avec son objectif
    expect(texts()).toContain('Construire une ambassade du tri et la relier');
    expect(w.over).toBeNull(); // l'ambassade, apparue à 30 s, retient la fin
    r.step([{ type: 'place', kind: 'ambassade', x: 1000, y: 150 }]);
    r.step([]);
    expect(r.objectives()[2].done).toBe(false); // posée, pas reliée : elle n'agit pas
    r.step([{ type: 'route', from: find('ambassade'), to: { x: 900, y: 400 } }]);
    until(r, () => !!w.over);
    later.push(...titles());
    expect(w.over).toBe('victoire');
    expect(later).toEqual(expect.arrayContaining(['Ambassade ouverte', 'Déchets lavés', 'Très sale à la décharge']));
    expect(r.objectives().map(o => o.done)).toEqual([true, true, true]); // le dernier palier reste affiché, coché
    expect(packets().some(p => p.reusable)).toBe(false); // réparables : mission 2
  });

  it('étape 3 sans décharge : les très sales s’entassent jusqu’au débordement', () => {
    const r = createRun(1, { ...MISSION_1, stages: MISSION_1.stages.slice(2) }),
      w = r.world;
    r.step([{ type: 'place', kind: 'recycleur', x: 600, y: 400, res: 'plastique' }]);
    r.step([{ type: 'place', kind: 'fabricant', x: 750, y: 400 }]);
    r.step([{ type: 'route', from: w.actors[2], to: { x: 600, y: 550 } }]);
    r.step([{ type: 'route', from: w.actors[3], to: { x: 750, y: 550 } }]);
    until(r, () => false);
    expect(w.over).toBe('debordement'); // la boucle tourne, mais rien ne prend les très sales
    const q = w.actors[0].queue;
    expect(q.filter(p => p.dirt === 2).length).toBeGreaterThan(q.length / 2);
  });

  it('un objectif atteint le reste, même si on démolit ensuite', () => {
    const r = createRun(1, MISSION_1);
    r.step([{ type: 'place', kind: 'recycleur', x: 600, y: 400, res: 'plastique' }]);
    r.step([{ type: 'demolish', id: r.world.actors.find(a => a.kind === 'recycleur')!.id }]);
    expect(r.objectives()[1]).toMatchObject({ text: 'Le poser sur la carte', done: true });
    expect(r.stage().index).toBe(0);
  });
});

describe('mission 2 : trier et réparer', () => {
  it('la boucle de la mission 1 tourne déjà ; plastique et verre ; pas encore de réparables ni d’événements', () => {
    const r = createRun(1, MISSION_2),
      w = r.world;
    expect(CAMPAIGN.slice(0, 4)).toEqual([MISSION_1, MISSION_2, MISSION_3, MISSION_4]);
    expect([r.hidden(), w.budget]).toEqual([['money', 'upgrade', 'rate', 'index'], Infinity]);
    expect(w.actors.map(a => a.kind)).toEqual(['quartier', 'tri', 'recycleur', 'fabricant', 'decharge']);
    const q = w.actors[0];
    for (const a of w.actors.slice(1)) expect(distancesTo(w, a.id).has(q.id)).toBe(true);
    expect(w.activeRes).toEqual(['plastique', 'verre']);
    expect([w.repairable, w.returnRepairable, r.nextEvent()]).toEqual([0, 0, null]);
    expect(MISSION_2.build).toContain('reparateur');
    expect(MISSION_2.build).not.toContain('garage');
  });

  it('verre, puis réparateur, puis trois événements datés ; tenir 3 minutes gagne', () => {
    const r = createRun(1, MISSION_2),
      w = r.world;
    const titles = () => r.notes().map(n => n.title),
      texts = () => r.objectives().map(o => o.text),
      find = (k: string, res?: string) => w.actors.find(a => a.kind === k && (!res || a.res === res))!;
    expect(titles()).toEqual(['Mission 2 : trier et réparer', 'Étape 1 : le verre']);
    expect(texts()).toEqual(['Construire un recycleur de verre', 'Recycler 5 déchets de verre']);

    r.step([{ type: 'place', kind: 'recycleur', x: 600, y: 400, res: 'verre' }]);
    r.step([{ type: 'route', from: find('recycleur', 'verre'), to: { x: 600, y: 550 } }]);
    until(r, () => r.stage().index === 1);
    expect(titles()).toEqual(['Recycleur de verre construit', 'Étape 2 : réparer plutôt que recycler']);
    expect([w.repairable, w.returnRepairable]).toEqual([0.3, 0.3]);
    expect(texts()).toEqual(['Construire un réparateur', 'Réparer 3 objets']);

    r.step([{ type: 'place', kind: 'reparateur', x: 420, y: 320 }]);
    r.step([{ type: 'route', from: find('reparateur'), to: { x: 420, y: 250 } }]);
    until(r, () => r.stage().index === 2);
    const t3 = w.time;
    expect(titles()).toEqual(['Réparateur construit', 'Étape 3 : l’imprévu']);
    expect(texts()).toEqual(['Tenir 3 minutes']); // pas de bonus : l'amélioration vient en mission 3
    expect(w.actors.filter(a => a.kind === 'quartier')).toHaveLength(2); // premier événement : tout de suite
    expect(r.nextEvent()).toMatchObject({ kind: 'matiere', res: 'metal', in: expect.closeTo(60, 0) });

    r.step([{ type: 'route', from: w.actors.filter(a => a.kind === 'quartier')[1], to: { x: 900, y: 400 } }]);
    until(r, () => w.activeRes.includes('metal'));
    expect(w.time - t3).toBeCloseTo(60, 0);
    expect(titles()).toEqual(['Nouveau déchet : le métal']);
    r.step([{ type: 'place', kind: 'recycleur', x: 540, y: 320, res: 'metal' }]);
    r.step([{ type: 'route', from: find('recycleur', 'metal'), to: { x: 540, y: 250 } }]);
    const rate = w.emitRate;
    until(r, () => w.emitRate > rate);
    expect([w.time - t3, w.emitRate / rate]).toEqual([expect.closeTo(120, 0), 2]);
    expect(titles()).toEqual(['Deux fois plus de déchets']);
    expect(r.nextEvent()).toBeNull(); // plus rien de prévu

    until(r, () => !!w.over);
    expect(w.over).toBe('victoire');
    expect(w.time - t3).toBeCloseTo(180, 0);
    expect(titles()).toEqual(['Trois minutes tenues !']);
  });

  it('étape 3 sans rien faire : le nouveau quartier déborde avant la fin', () => {
    const r = createRun(1, { ...MISSION_2, stages: MISSION_2.stages.slice(2) });
    until(r, () => !!r.world.over);
    expect(r.world.over).toBe('debordement');
    expect(r.world.time).toBeLessThan(180);
  });
});

describe('mission 3 : la rivière', () => {
  const roadAt = (w: ReturnType<typeof createRun>['world'], x: number, y: number) =>
    w.routes.find(r => distToPolyline({ x, y }, r.points) < 12)!;

  it('le quartier, seul sur l’autre rive ; deux décharges, deux détours ; notions cachées', () => {
    const r = createRun(1, MISSION_3),
      w = r.world;
    const [q, t] = w.actors;
    expect([q.kind, t.kind, q.x < 590, t.x > 690]).toEqual(['quartier', 'tri', true, true]);
    expect(distancesTo(w, t.id).has(q.id)).toBe(false);
    expect(w.actors.filter(a => a.kind === 'decharge')).toHaveLength(2);
    expect([roadAt(w, 860, 280), roadAt(w, 860, 440)].every(Boolean)).toBe(true);
    expect(r.hidden()).toEqual(['upgrade', 'rate', 'index']);
    expect(r.objectives().map(o => o.text)).toEqual(['Relier le quartier au centre de tri']);
  });

  it('pont et ménage, puis 100 €/min, puis des pannes de plus en plus graves ; l’atelier et l’amélioration aident', () => {
    const r = createRun(1, MISSION_3),
      w = r.world;
    const titles = () => r.notes().map(n => n.title),
      texts = () => r.objectives().map(o => o.text),
      find = (k: string) => w.actors.find(a => a.kind === k)!;
    expect(titles()).toEqual(['Mission 3 : l’argent entre en jeu', 'Étape 1 : la rivière']);

    const b = w.budget;
    r.step([{ type: 'route', from: w.actors[0], to: { x: 760, y: 360 } }]);
    expect(b - w.budget).toBeGreaterThan(50); // un pont : bien plus cher que la même route à terre
    expect(titles()).toEqual(['Pont construit']);
    until(r, () => w.time >= 30);
    expect(titles()).toEqual(['Faire le ménage']);
    expect(texts()).toEqual([
      'Relier le quartier au centre de tri',
      'Vendre la décharge en trop',
      'Détruire les 2 détours inutiles',
    ]);
    r.step([{ type: 'demolish', id: w.actors.filter(a => a.kind === 'decharge')[1].id }]);
    expect(titles()).toEqual(['Décharge vendue']);
    r.step([{ type: 'removeRoute', id: roadAt(w, 860, 280).id }]);
    r.step([{ type: 'removeRoute', id: roadAt(w, 860, 440).id }]);

    // étape 2 : l'argent par minute et l'indice apparaissent ; un deuxième quartier
    expect(r.stage().index).toBe(1);
    expect(titles()).toEqual(['Routes dégagées', 'Étape 2 : la rentabilité']);
    expect(r.hidden()).toEqual(['upgrade']);
    expect(texts()).toEqual(['Dépasser 100 € par minute']);
    r.step([]);
    const q2 = w.actors.filter(a => a.kind === 'quartier')[1];
    expect(q2.x).toBeGreaterThan(690); // rive droite
    r.step([{ type: 'route', from: q2, to: find('fabricant') }]);
    until(r, () => r.stage().index === 2);
    expect(titles()).toEqual(['Attention à la faillite', '100 € par minute !', 'Étape 3 : les pannes']);

    // étape 3 : l'amélioration se montre ; pannes à 20 s, 80 s, 140 s ; l'atelier les écourte
    const t3 = w.time;
    expect(r.hidden()).toEqual([]);
    r.step([{ type: 'place', kind: 'atelier', x: 1040, y: 520 }]);
    r.step([{ type: 'route', from: find('atelier'), to: find('fabricant') }]);
    const broken = () => w.actors.filter(a => a.offlineUntil > w.time);
    until(r, () => broken().length > 0);
    expect([w.time - t3, broken().length]).toEqual([expect.closeTo(20, 0), 1]);
    expect(broken()[0].offlineUntil - w.time).toBeCloseTo(30 * 0.75, 0); // 30 s, −25 % avec l'atelier
    until(r, () => w.time - t3 >= 40);
    expect(titles()).toEqual(['Améliorer un bâtiment']);
    expect(r.objectives().map(o => [o.text, o.bonus])).toEqual([
      ['Tenir 3 minutes', false],
      ['Améliorer un bâtiment', true],
    ]);
    r.step([{ type: 'upgrade', id: find('tri').id }]);
    expect(titles()).toEqual(['Bâtiment amélioré']);
    until(r, () => broken().length > 1);
    expect([w.time - t3, broken().length]).toEqual([expect.closeTo(80, 0), 3]);
    until(r, () => w.time - t3 >= 141);
    expect(broken().length).toBe(5);
    expect(titles()).toEqual(['Les pannes s’aggravent', 'Grosse panne']);
    until(r, () => !!w.over);
    expect(w.over).toBe('victoire');
    expect(titles()).toEqual(['Trois minutes tenues !']);
  });
});

describe('mission 4 : la ville', () => {
  type W = ReturnType<typeof createRun>['world'];
  const find = (w: W, k: string, res?: string) => w.actors.find(a => a.kind === k && (!res || a.res === res))!;
  const quartiers = (w: W) => w.actors.filter(a => a.kind === 'quartier');
  /** Déplace un bâtiment : le vendre, le reposer, le relier. */
  const move = (
    r: ReturnType<typeof createRun>,
    kind: string,
    x: number,
    y: number,
    to: { x: number; y: number },
    res?: string,
  ) => {
    r.step([{ type: 'demolish', id: find(r.world, kind, res).id }]);
    r.step([{ type: 'place', kind: kind as 'tri', x, y, ...(res ? { res: res as 'verre' } : {}) }]);
    r.step([{ type: 'route', from: find(r.world, kind, res), to }]);
  };
  /** Les étapes 1 et 2 jouées proprement : décharge et tri éloignés, réparateur près du quartier de gauche. */
  const toStage3 = (r: ReturnType<typeof createRun>) => {
    const w = r.world;
    move(r, 'decharge', 300, 640, { x: 300, y: 380 });
    move(r, 'tri', 850, 560, { x: 850, y: 470 });
    r.step([]);
    r.step([{ type: 'place', kind: 'reparateur', x: 200, y: 300 }]);
    r.step([{ type: 'route', from: find(w, 'reparateur'), to: { x: 200, y: 380 } }]);
    until(r, () => r.stage().index === 2);
  };

  it('l’urbanisme est actif ; au départ, la décharge et le tri gênent les deux quartiers', () => {
    const r = createRun(1, MISSION_4),
      w = r.world;
    expect([w.urbanisme, r.hidden()]).toEqual([true, []]);
    expect(quartiers(w).map(q => nuisance(w, q) > 0.3)).toEqual([true, true]);
    expect(r.objectives()).toMatchObject([{ text: 'Plus aucun quartier gêné', value: 0, target: 2 }]);
  });

  it('éloigner ce qui gêne, un réparateur voisin, puis la ville grandit : déplacer et améliorer tient 3 minutes', () => {
    const r = createRun(1, MISSION_4),
      w = r.world;
    const titles: string[] = [];
    const log = () => titles.push(...r.notes().map(n => n.title));
    move(r, 'decharge', 300, 640, { x: 300, y: 380 });
    move(r, 'tri', 850, 560, { x: 850, y: 470 });
    log();
    expect(titles).toContain('Quartiers tranquilles');
    expect(r.stage().index).toBe(1);
    r.step([{ type: 'place', kind: 'reparateur', x: 200, y: 300 }]);
    r.step([{ type: 'route', from: find(w, 'reparateur'), to: { x: 200, y: 380 } }]);
    log();
    expect(titles).toContain('Bon voisin');
    expect(neighborly(w, quartiers(w)[0])).toBeGreaterThan(0);
    until(r, () => r.stage().index === 2);
    const t3 = w.time;
    r.step([]);
    const q3 = quartiers(w)[2];
    expect(nuisance(w, q3)).toBeGreaterThan(0.2); // il s'installe contre le recycleur de verre
    r.step([{ type: 'route', from: q3, to: { x: 1120, y: 470 } }]);
    move(r, 'recycleur', 1210, 420, { x: 1180, y: 470 }, 'verre');
    r.step([{ type: 'upgrade', id: find(w, 'tri').id }]);
    until(r, () => w.time - t3 >= 61);
    const q4 = quartiers(w)[3];
    expect(nuisance(w, q4)).toBeGreaterThan(0.5); // contre le recycleur de plastique
    r.step([{ type: 'route', from: q4, to: { x: 640, y: 380 } }]);
    move(r, 'recycleur', 760, 620, { x: 760, y: 470 }, 'plastique');
    r.step([{ type: 'upgrade', id: find(w, 'tri').id }]);
    r.step([{ type: 'upgrade', id: find(w, 'recycleur', 'plastique').id }]);
    r.step([{ type: 'upgrade', id: find(w, 'recycleur', 'verre').id }]);
    until(r, () => !!w.over);
    log();
    expect(w.over).toBe('victoire');
    expect(titles).toEqual(expect.arrayContaining(['La ville grossit', 'Ville tranquille', 'La ville respire']));
  });

  it('étape 3 en reliant seulement les nouveaux quartiers, sans rien déplacer : ça déborde', () => {
    const r = createRun(1, MISSION_4),
      w = r.world;
    toStage3(r);
    const t3 = w.time;
    r.step([]);
    r.step([{ type: 'route', from: quartiers(w)[2], to: { x: 1120, y: 470 } }]);
    until(r, () => w.time - t3 >= 61);
    r.step([{ type: 'route', from: quartiers(w)[3], to: { x: 640, y: 380 } }]);
    until(r, () => !!w.over);
    expect(w.over).toBe('debordement');
  });
});

describe('missions 5 à 8 : facile, moyen, difficile, extrême', () => {
  it('huit missions ; les quatre premières pour apprendre, puis une difficulté croissante', () => {
    expect(CAMPAIGN.map(m => m.level)).toEqual([
      'apprentissage',
      'apprentissage',
      'apprentissage',
      'apprentissage',
      'facile',
      'moyen',
      'difficile',
      'extreme',
    ]);
  });

  it('sans rien faire, chacune finit par déborder', () => {
    for (const m of [MISSION_5, MISSION_6, MISSION_7, MISSION_8]) {
      const r = createRun(1, m);
      until(r, () => false);
      expect(r.world.over).toBe('debordement');
    }
  });

  it('mission 5 : un recycleur de verre, puis le nouveau quartier relié, suffisent', () => {
    const r = createRun(1, MISSION_5),
      w = r.world;
    const find = (k: string, res?: string) => w.actors.find(a => a.kind === k && (!res || a.res === res))!;
    expect(r.objectives().map(o => o.text)).toEqual([
      'Construire un recycleur de verre',
      'Atteindre 70 % de circularité',
    ]);
    r.step([{ type: 'place', kind: 'recycleur', x: 720, y: 480, res: 'verre' }]);
    r.step([{ type: 'route', from: find('recycleur', 'verre'), to: find('tri') }]);
    r.step([{ type: 'route', from: find('recycleur', 'verre'), to: find('fabricant') }]);
    until(r, () => r.stage().index === 1);
    r.step([]);
    r.step([{ type: 'route', from: w.actors.filter(a => a.kind === 'quartier')[1], to: find('tri') }]);
    until(r, () => !!w.over);
    expect(w.over).toBe('victoire');
  });
});

describe('scénarios', () => {
  it('les quartiers arrivent aux emplacements prévus, dans l’ordre', () => {
    const slots = [
      { x: 300, y: 300 },
      { x: 700, y: 500 },
    ];
    const s: Scenario = { ...infini('plaine'), id: 'essai', quartiers: slots };
    const r = createRun(1, s);
    run(r, 61);
    const q = r.world.actors.filter(a => a.kind === 'quartier');
    expect(q.map(a => ({ x: a.x, y: a.y }))).toEqual([slots[0]]);
  });

  it('réseau infini : aucun objectif, on ne gagne jamais', () => {
    const r = createRun(1, infini('plaine'));
    r.world.earned = 1e9;
    r.step([]);
    expect(r.objectives()).toEqual([]);
    expect(r.notes()).toEqual([]);
    expect(r.world.over).not.toBe('victoire');
  });

  it('prix propres au scénario', () => {
    const { world: w } = createRun(1, { ...infini('plaine'), prices: { dump: 3 } });
    expect(w.prices).toMatchObject({ dump: 3, recycle: 4 });
  });
});
