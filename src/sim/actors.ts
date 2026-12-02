import { ACTOR_DEFS, DT } from './defs';
import type { Actor, Packet, Res, Tally, World } from './types';

/** Ce qu'un acteur accepte d'un camion. */
export function accepts(a: Actor, p: Packet): boolean {
  switch (a.kind) {
    case 'quartier':
      return p.kind === 'objet';
    case 'tri':
      return p.kind === 'dechet' && p.dirt < 2;
    case 'recycleur':
      return p.kind === 'dechet' && p.dirt < 2 && p.res === a.res;
    case 'fabricant':
      return p.kind === 'matiere';
    case 'reparateur':
      return p.kind === 'dechet' && p.dirt < 2 && p.reusable;
    case 'decharge':
      return p.kind === 'dechet' && p.dirt === 2;
    case 'garage':
    case 'ambassade':
    case 'ressourcerie':
    case 'atelier':
    case 'bureau':
      return false;
  }
}

function tally(w: World, what: Tally, res: Res) {
  w.totals[what]++;
  (w.byRes[res] ??= { recycle: 0, fabricate: 0, repair: 0, dump: 0, clean: 0 })[what]++;
}

function pay(w: World, a: Actor, v: number) {
  w.budget += v;
  if (v > 0) w.earned += v;
  w.cash.push({ t: w.time, id: a.id, kind: a.kind, v });
}

/** Traite a.queue au débit de l'acteur : un paquet par unité de crédit, tant que la sortie a de la place. */
export function processActor(w: World, a: Actor): void {
  if (a.kind === 'quartier') return;
  const cap = ACTOR_DEFS[a.kind].capacity;
  a.credit += ACTOR_DEFS[a.kind].rate * (1 + 0.5 * (a.level - 1)) * DT;
  while (a.credit >= 1 - 1e-9 && a.queue.length && a.out.length < cap) {
    a.credit -= 1;
    const p = a.queue.shift()!;
    const share = p.dirt === 1 ? 0.5 : 1; // un déchet sale rapporte moitié moins
    const made = (kind: Packet['kind'], repaired = false) =>
      a.out.push({ id: w.nextId++, res: p.res, kind, dirt: 0, reusable: false, repaired });
    if (a.kind === 'decharge') {
      pay(w, a, -w.prices.dump);
      w.log.push({ t: w.time, ev: 'leak' });
      tally(w, 'dump', p.res);
    } else if (a.kind === 'recycleur') {
      pay(w, a, w.prices.recycle * share);
      w.log.push({ t: w.time, ev: 'recycle' });
      tally(w, 'recycle', p.res);
      made('matiere');
    } else if (a.kind === 'fabricant') {
      pay(w, a, w.prices.fabricate);
      tally(w, 'fabricate', p.res);
      made('objet');
    } else if (a.kind === 'reparateur') {
      pay(w, a, w.prices.repair * share);
      w.log.push({ t: w.time, ev: 'repair' });
      tally(w, 'repair', p.res);
      made('objet', true);
    } else {
      if (p.dirt === 1) tally(w, 'clean', p.res);
      a.out.push({ ...p, dirt: 0 }); // le centre de tri lave les déchets sales
    }
  }
  if (a.credit > 1) a.credit = 1; // pas de crédit accumulé à vide
}
