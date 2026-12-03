import { BACS, weighted } from './bacs';
import { dirtFactor, repairChance } from './chances';
import { ACTOR_DEFS, DT } from './defs';
import { nextRandom } from './rng';
import type { Actor, Packet, Res, Tally, World } from './types';

/** Ce qu'un acteur accepte d'un camion ; `bacs` : selon les règles de Trizzycle. */
export function accepts(a: Actor, p: Packet, bacs = false): boolean {
  if (bacs) return acceptsBac(a, p);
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
    case 'incinerateur':
    case 'composteur':
    case 'dechetterie':
      return false;
  }
}

/** Trizzycle : chaque bac a sa filière ; un réparable ne va qu'au réparateur. */
function acceptsBac(a: Actor, p: Packet): boolean {
  if (p.kind === 'objet') return a.kind === 'quartier';
  if (p.kind === 'matiere') return a.kind === 'fabricant';
  switch (a.kind) {
    case 'tri':
      return p.res === 'jaune';
    case 'recycleur':
      return p.res === a.res && !p.reusable;
    case 'reparateur':
      return p.reusable;
    case 'composteur':
      return p.res === 'bio';
    case 'dechetterie':
      return p.res === 'encombrant' && !p.reusable;
    case 'incinerateur':
    case 'decharge':
      return p.res === 'gris';
    default:
      return false;
  }
}

/** Le déchet tiré du bac jaune est-il une erreur de tri ? Le centre de sensibilisation en réduit la part. */
const nextRefus = (w: World): boolean => nextRandom(w) < w.contamination * dirtFactor(w);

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
    const made = (kind: Packet['kind'], repaired = false, res = p.res, reusable = false) =>
      a.out.push({ id: w.nextId++, res, kind, dirt: 0, reusable, repaired });
    if (a.kind === 'tri' && w.bacs) {
      // le bac jaune séparé : un refus de tri part aux ordures, le reste dans sa matière
      made('dechet', false, nextRefus(w) ? 'gris' : weighted(w, BACS.jaune));
    } else if (a.kind === 'dechetterie') {
      const draw = nextRandom(w),
        reuse = repairChance(w, BACS.reuse);
      if (draw < reuse) made('dechet', false, 'encombrant', true);
      else made('dechet', false, draw < reuse + BACS.metal ? 'metal' : 'gris');
    } else if (a.kind === 'composteur') {
      pay(w, a, w.prices.recycle);
      w.log.push({ t: w.time, ev: 'recycle' });
      tally(w, 'recycle', p.res);
      made('objet'); // le compost retourne aux jardins des quartiers
    } else if (a.kind === 'incinerateur') {
      pay(w, a, BACS.burn); // un peu d'énergie récupérée, mais rien ne revient
      w.log.push({ t: w.time, ev: 'leak' });
      tally(w, 'dump', p.res);
    } else if (a.kind === 'decharge') {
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
