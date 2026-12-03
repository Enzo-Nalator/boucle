import { describe, expect, it } from 'vitest';
import { measure, objectiveText, type Objective } from '../../src/sim/objectives';
import { applyCommand, createWorld } from '../../src/sim/world';
import { place, run } from '../helpers';
import type { Packet } from '../../src/sim/types';

const pk = (p: Partial<Packet>): Packet => ({
  id: 0,
  res: 'plastique',
  kind: 'dechet',
  dirt: 0,
  reusable: false,
  repaired: false,
  ...p,
});

describe('objectifs', () => {
  it('« gagner » compte les gains de traitement, sans déduire les dépenses ni compter les remboursements', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    const r = place(w, 'recycleur', 200, 200, 'plastique'),
      d = place(w, 'decharge', 400, 200);
    w.actors.find(a => a.id === r)!.queue = [pk({ id: 1 }), pk({ id: 2 })];
    w.actors.find(a => a.id === d)!.queue = [pk({ id: 3, dirt: 2 })];
    run(w, 5);
    expect(w.earned).toBe(2 * w.prices.recycle); // la décharge coûte, mais ne retire rien aux gains
    applyCommand(w, { type: 'demolish', id: d });
    expect(w.earned).toBe(2 * w.prices.recycle); // remboursement : pas un gain
  });

  it('compte depuis le début ce qui est recyclé, fabriqué, jeté et lavé', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    w.emitRate = 0;
    const at = (id: number) => w.actors.find(a => a.id === id)!;
    at(place(w, 'tri', 100, 100)).queue = [pk({ id: 1, dirt: 1 }), pk({ id: 2 })];
    at(place(w, 'recycleur', 300, 100, 'plastique')).queue = [pk({ id: 3 })];
    at(place(w, 'fabricant', 500, 100)).queue = [pk({ id: 4, kind: 'matiere' }), pk({ id: 5, kind: 'matiere' })];
    at(place(w, 'decharge', 700, 100)).queue = [pk({ id: 6, dirt: 2 })];
    run(w, 5);
    expect(w.totals).toEqual({ recycle: 1, fabricate: 2, repair: 0, dump: 1, clean: 1 }); // le tri ne lave que le sale
    expect(objectiveText({ type: 'count', what: 'dump', amount: 1 })).toBe('Jeter 1 déchet très sale');
    expect(measure(w, { type: 'count', what: 'fabricate', amount: 10 })).toMatchObject({
      text: 'Fabriquer 10 objets',
      value: 2,
      target: 10,
      done: false,
    });
  });

  it('mesures par matière, réparations, et « tenir » depuis l’ouverture du palier', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    const at = (id: number) => w.actors.find(a => a.id === id)!;
    at(place(w, 'recycleur', 300, 100, 'verre')).queue = [pk({ id: 1, res: 'verre' }), pk({ id: 2, res: 'verre' })];
    at(place(w, 'reparateur', 500, 100)).queue = [pk({ id: 3, reusable: true })];
    place(w, 'recycleur', 700, 100, 'plastique');
    run(w, 5);
    const verre: Objective = { type: 'count', what: 'recycle', res: 'verre', amount: 5 };
    expect(measure(w, verre)).toMatchObject({ text: 'Recycler 5 déchets de verre', value: 2 });
    expect(measure(w, { type: 'count', what: 'recycle', res: 'metal', amount: 1 }).value).toBe(0);
    expect(measure(w, { type: 'count', what: 'repair', amount: 5 })).toMatchObject({
      text: 'Réparer 5 objets',
      value: 1,
    });
    expect(measure(w, { type: 'build', kind: 'recycleur', res: 'metal' })).toMatchObject({
      text: 'Construire un recycleur de métal',
      done: false,
    });
    expect(measure(w, { type: 'build', kind: 'recycleur', res: 'verre' }).done).toBe(true);
    w.time = 100;
    expect(measure(w, { type: 'survive', seconds: 180 }, 40)).toMatchObject({
      text: 'Tenir 3 minutes',
      value: 60,
      target: 180,
      unit: 's',
      done: false,
    });
    expect(objectiveText({ type: 'survive', seconds: 90 })).toBe('Tenir 90 s');
  });

  it('« améliorer », « l’un ou l’autre », et le drapeau bonus', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    const t = place(w, 'tri', 100, 100);
    const either: Objective = {
      type: 'any',
      of: [
        { type: 'upgrade', kind: 'tri' },
        { type: 'build', kind: 'tri', count: 2 },
      ],
      bonus: true,
    };
    expect(measure(w, either)).toMatchObject({
      text: 'Améliorer un centre de tri ou Construire un centre de tri',
      value: 0, // atteint ou pas
      target: 1,
      done: false,
      bonus: true,
    });
    applyCommand(w, { type: 'upgrade', id: t });
    expect(measure(w, { type: 'upgrade', kind: 'tri' })).toMatchObject({ value: 1, target: 1, done: true });
    expect(measure(w, either).done).toBe(true);
    expect(measure(w, { type: 'upgrade', kind: 'tri', level: 3 })).toMatchObject({
      text: 'Améliorer un centre de tri au niveau 3',
      done: false,
    });
  });

  it('argent par minute, « au plus », routes détruites, et améliorer n’importe quel bâtiment', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    const t = place(w, 'tri', 100, 100);
    place(w, 'decharge', 300, 100);
    place(w, 'decharge', 500, 100);
    expect(measure(w, { type: 'rate', amount: 100 })).toMatchObject({ text: 'Dépasser 100 € par minute', value: 0 });
    w.cash.push({ t: w.time, id: t, kind: 'recycleur', v: 200 }); // 200 € gagnés dans la minute, moins l'entretien
    expect(measure(w, { type: 'rate', amount: 100 })).toMatchObject({ unit: '€/min', done: true });
    const one: Objective = { type: 'atMost', kind: 'decharge', count: 1 };
    expect(measure(w, one)).toMatchObject({ text: 'N’avoir qu’une décharge', done: false });
    applyCommand(w, { type: 'demolish', id: w.actors.at(-1)!.id });
    expect(measure(w, one).done).toBe(true);
    applyCommand(w, { type: 'route', from: w.actors[0], to: w.actors[1] }); // du tri à la décharge restante
    const gone: Objective = {
      type: 'cleared',
      at: [
        { x: 200, y: 100 },
        { x: 200, y: 600 },
      ],
    };
    expect(measure(w, gone)).toMatchObject({ text: 'Détruire 2 routes inutiles', value: 1, target: 2 });
    applyCommand(w, { type: 'removeRoute', id: w.routes[0].id });
    expect(measure(w, gone).done).toBe(true);
    expect(measure(w, { type: 'upgrade' })).toMatchObject({ text: 'Améliorer un bâtiment', done: false });
    applyCommand(w, { type: 'upgrade', id: t });
    expect(measure(w, { type: 'upgrade' }).done).toBe(true);
  });

  it('urbanisme : « plus aucun quartier gêné » compte les quartiers tranquilles ; « près d’un quartier »', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    w.urbanisme = true;
    place(w, 'quartier', 100, 300);
    place(w, 'quartier', 900, 300);
    const d = place(w, 'decharge', 160, 300);
    expect(measure(w, { type: 'calm' })).toMatchObject({ text: 'Plus aucun quartier gêné', value: 1, target: 2 });
    applyCommand(w, { type: 'demolish', id: d });
    expect(measure(w, { type: 'calm' }).done).toBe(true);
    const near: Objective = { type: 'near', kind: 'reparateur' };
    place(w, 'reparateur', 500, 300);
    expect(measure(w, near)).toMatchObject({ text: 'Placer un réparateur près d’un quartier', done: false });
    place(w, 'reparateur', 900, 450);
    expect(measure(w, near).done).toBe(true);
  });

  it('« atteindre X % de circularité » : l’indice de la dernière minute', () => {
    const w = createWorld(1);
    for (let i = 0; i < 10; i++) w.log.push({ t: 0, ev: 'emit' });
    for (let i = 0; i < 7; i++) w.log.push({ t: 0, ev: 'recycle' });
    expect(measure(w, { type: 'index', percent: 70 })).toMatchObject({
      text: 'Atteindre 70 % de circularité',
      value: 70,
      unit: '%',
      done: true,
    });
  });

  it('mesures : gagner, construire, relier', () => {
    const w = createWorld(1);
    w.budget = 1e6;
    w.earned = 150.6;
    expect(measure(w, { type: 'earn', amount: 400 })).toEqual({
      text: 'Gagner 400 €',
      value: 150.6,
      target: 400,
      unit: '€',
      done: false,
      bonus: false,
    });
    place(w, 'quartier', 100, 300);
    place(w, 'recycleur', 400, 300, 'plastique');
    place(w, 'fabricant', 700, 300);
    expect(measure(w, { type: 'build', kind: 'recycleur' })).toMatchObject({
      text: 'Construire un recycleur',
      done: true,
    });
    expect(measure(w, { type: 'build', kind: 'tri' })).toMatchObject({ value: 0, done: false });
    const link: Objective = { type: 'link', kinds: ['recycleur', 'fabricant'] };
    expect(measure(w, link)).toMatchObject({ value: 0, target: 2 });
    applyCommand(w, { type: 'route', from: w.actors[0], to: w.actors[1] }); // le recycleur seul
    expect(measure(w, link)).toMatchObject({ value: 1, target: 2, done: false });
  });
});
