import {
  ACTOR_DEFS,
  ATELIER,
  CROSS_RADIUS,
  CROSS_SLOW,
  DT,
  DWELL,
  GARAGE,
  OUTAGE,
  ROUTE_SPEED,
  TRUCKS_PER_LINK,
} from './defs';
import { accepts, processActor } from './actors';
import { BACS, binOf, FILIERE, weighted } from './bacs';
import { dirtFactor, repairChance } from './chances';
import { bestLevel } from './support';
import { emitFactor, soilFactor } from './urba';
import { inWindow } from './metrics';
import { degrees, distancesTo, leave } from './network';
import { nextRandom } from './rng';
import { applyCommand } from './world';
import type { Actor, ActorKind, Command, Packet, World } from './types';

const OVERFLOW_LIMIT = 5,
  LOAD_PX = 150, // un paquet d'avance chez un destinataire « vaut » 150 px de trajet en plus
  EPS = 1e-9;

/** Durée d'une panne de `base` s pour ce bâtiment : ses améliorations et le meilleur atelier l'écourtent. */
export const outageFor = (w: World, a: Actor, base = OUTAGE.duration): number =>
  base * Math.max(0, 1 - OUTAGE.levelCut * (a.level - 1)) * Math.max(0, 1 - ATELIER.cut * bestLevel(w, 'atelier'));

/** Met en panne `count` bâtiments différents, au hasard, hors quartiers ; `base` : durée avant réductions. */
export function breakDown(w: World, count: number, base?: number): void {
  const pool = w.actors.filter(a => a.kind !== 'quartier');
  for (let i = 0; i < count && pool.length; i++) {
    const a = pool.splice(Math.floor(nextRandom(w) * pool.length), 1)[0];
    a.offlineUntil = w.time + outageFor(w, a, base);
  }
}

export { dirtFactor, repairChance };

/** Saleté d'un déchet jeté par un quartier, selon ses chances d'être sale ou directement très sale. */
function soil(w: World, dirty: number, veryDirty: number): Packet['dirt'] {
  const draw = nextRandom(w),
    f = dirtFactor(w),
    late = (t: number, rate: number) => w.dirtEvery > 0 && rate > 0 && t >= w.dirtEvery;
  let d: Packet['dirt'] = draw < veryDirty * f ? 2 : draw < (veryDirty + dirty) * f ? 1 : 0;
  if (late(w.since.veryDirty, veryDirty)) d = 2;
  else if (d === 0 && late(w.since.dirty, dirty)) d = 1;
  if (d === 2) w.since.veryDirty = 0;
  if (d === 1) w.since.dirty = 0;
  return d;
}

function emit(w: World, a: Actor) {
  a.credit += w.emitRate * emitFactor(w, a) * DT; // urbanisme : un quartier gêné jette plus
  while (a.credit >= 1 - EPS) {
    a.credit -= 1;
    // Trizzycle : un bac, selon sa part ; jamais sale (la contamination y devient les refus du bac jaune)
    const res = w.bacs
      ? weighted(w, Object.fromEntries(w.activeRes.map(r => [r, BACS.share[r] ?? 1])))
      : w.activeRes[Math.floor(nextRandom(w) * w.activeRes.length)];
    const k = soilFactor(w, a);
    const dirt = w.bacs ? 0 : soil(w, w.contamination * k, w.veryDirty * k);
    const reusable = nextRandom(w) < repairChance(w, w.repairable, a);
    a.queue.push({ id: w.nextId++, res, kind: 'dechet', dirt, reusable, repaired: false });
    w.log.push({ t: w.time, ev: 'emit' });
  }
}

/** Types de destinataires, du préféré au dernier recours. */
function tiers(w: World, from: Actor, p: Packet): ActorKind[] {
  if (p.kind === 'matiere') return ['fabricant'];
  if (p.kind === 'objet') return ['quartier'];
  if (w.bacs) return p.reusable ? ['reparateur'] : (FILIERE[p.res] ?? ['recycleur']);
  if (p.dirt === 2) return ['decharge']; // un très sale file droit à la décharge
  return from.kind === 'quartier' ? ['tri', 'reparateur', 'recycleur'] : ['reparateur', 'recycleur'];
}

/**
 * Où envoyer le paquet : le bâtiment le mieux placé du premier type atteignable par le réseau. `null` : personne
 * d'atteignable n'en veut ; `'attendre'` : il y a preneur, mais plus de place pour l'instant. Un réparateur plein
 * laisse passer au choix suivant.
 */
function choose(w: World, from: Actor, p: Packet): Actor | 'attendre' | null {
  let waiting = false;
  for (const kind of tiers(w, from, p)) {
    const reach = w.actors.filter(
      x => x !== from && x.kind === kind && accepts(x, p, w.bacs) && distancesTo(w, x.id).has(from.id),
    );
    if (!reach.length) continue;
    let best: Actor | null = null,
      score = Infinity;
    for (const x of reach) {
      let inbound = 0,
        link = 0;
      for (const t of w.trucks)
        if (t.to === x.id) {
          inbound += t.load.length;
          if (t.from === from.id) link++;
        }
      const load = x.queue.length + inbound;
      if (link >= TRUCKS_PER_LINK || (x.kind !== 'quartier' && load >= ACTOR_DEFS[x.kind].capacity)) continue;
      const s = (load + x.returns.length) * LOAD_PX + distancesTo(w, x.id).get(from.id)! - x.priority * 1e6;
      if (s < score) [best, score] = [x, s];
    }
    if (best) return best;
    if (kind !== 'reparateur') return 'attendre';
    waiting = true;
  }
  return waiting ? 'attendre' : null;
}

/** Le centre de tri se trompe parfois : le paquet propre part chez un recycleur d'une autre matière. */
function missort(w: World, tri: Actor, p: Packet, to: Actor): Actor {
  if (w.bacs || tri.kind !== 'tri' || p.dirt === 2 || nextRandom(w) >= Math.max(0.01, 0.1 - 0.03 * (tri.level - 1)))
    return to;
  const wrong = w.actors.filter(x => x.kind === 'recycleur' && !accepts(x, p) && distancesTo(w, x.id).has(tri.id));
  return wrong.length ? wrong[Math.floor(nextRandom(w) * wrong.length)] : to;
}

/** Meilleur niveau parmi les garages en service reliés à une route ; 0 sans garage. */
export const garageLevel = (w: World): number => bestLevel(w, 'garage');

/**
 * Envoie les paquets prêts (quartier : queue ; autres : out). Un paquet qui ne peut pas partir n'empêche pas les
 * suivants de passer ; il attend aussi longtemps qu'il le faut, quitte à remplir le bâtiment. Avec un garage, un
 * camion emporte aussi les autres paquets prêts qui vont au même endroit, jusqu'à `cap`.
 */
function dispatch(w: World, a: Actor, cap: number) {
  if (a.kind === 'decharge') return;
  const src = a.kind === 'quartier' ? a.queue : a.out;
  for (const p of src) p.ready ??= w.time + DWELL;
  const waiting = (p: Packet) => p.ready! > w.time + EPS;
  for (let i = 0; i < src.length;) {
    const p = src[i],
      to = waiting(p) ? 'attendre' : choose(w, a, p);
    if (to === null) p.stuck = (p.stuck ?? 0) + DT;
    else if (!waiting(p)) delete p.stuck; // il a de nouveau un preneur (même s'il doit attendre une place)
    if (to === null || to === 'attendre') {
      i++;
      continue;
    }
    const dest = missort(w, a, p, to),
      load = src.splice(i, 1);
    for (let j = i; j < src.length && load.length < cap;) {
      const q = src[j];
      if (!waiting(q) && choose(w, a, q) === to && missort(w, a, q, to) === dest) load.push(...src.splice(j, 1));
      else j++;
    }
    for (const q of load) {
      delete q.ready;
      delete q.stuck;
    }
    w.trucks.push({ load, from: a.id, to: dest.id, ...leave(w, a.id, dest.id)! });
  }
}

function deliver(w: World, dest: Actor, p: Packet) {
  if (dest.kind !== 'quartier') return void dest.queue.push(p);
  dest.returns.push({
    at: w.time + (p.repaired ? 120 : 60),
    // décidés au retour ; Trizzycle : l'objet finit dans son bac (un emballage repart au jaune)
    packet: {
      ...p,
      id: w.nextId++,
      res: w.bacs ? binOf(p.res) : p.res,
      kind: 'dechet',
      dirt: 0,
      reusable: false,
      repaired: false,
    },
  });
}

/**
 * Fait rouler les camions ; à chaque nœud, ils prennent le plus court chemin vers leur destinataire. Arrivé, un
 * camion livre ce qui entre et attend devant avec le reste.
 */
function advance(w: World, speed: number) {
  const deg = degrees(w),
    busy = new Set(w.junctions.filter(j => (deg.get(j.id) ?? 0) >= 3).map(j => j.id)),
    roads = new Map(w.routes.map(r => [r.id, r]));
  const lose = (n: number) => {
    for (let i = 0; i < n; i++) w.log.push({ t: w.time, ev: 'leak' });
  };
  w.trucks = w.trucks.filter(t => {
    const r = roads.get(t.road)!,
      slow = (busy.has(r.a) && t.d < CROSS_RADIUS) || (busy.has(r.b) && r.length - t.d < CROSS_RADIUS);
    t.d = Math.max(0, Math.min(r.length, t.d + t.dir * speed * (slow ? CROSS_SLOW : 1) * DT));
    if (t.dir === 1 ? t.d < r.length : t.d > 0) return true;
    const node = t.dir === 1 ? r.b : r.a;
    if (node !== t.to) {
      const next = leave(w, node, t.to);
      if (next) Object.assign(t, next);
      else lose(t.load.length); // la route a disparu devant lui
      return !!next;
    }
    const dest = w.actors.find(a => a.id === t.to)!;
    const ok = t.load.filter(p => accepts(dest, p, w.bacs));
    lose(t.load.length - ok.length); // erreur de tri : refusé à l'arrivée
    t.load = ok;
    while (t.load.length && (dest.kind === 'quartier' || dest.queue.length < ACTOR_DEFS[dest.kind].capacity))
      deliver(w, dest, t.load.shift()!);
    return t.load.length > 0;
  });
}

export function step(w: World, commands: Command[]): void {
  if (w.over) return;
  for (const c of commands) applyCommand(w, c);
  const on = (a: Actor) => a.offlineUntil <= w.time;
  if (w.dirtEvery > 0) {
    w.since.dirty += DT;
    w.since.veryDirty += DT;
  }
  for (const a of w.actors) {
    if (a.kind !== 'quartier' || !on(a)) continue;
    emit(w, a);
    const due = a.returns.filter(x => x.at <= w.time);
    a.returns = a.returns.filter(x => x.at > w.time);
    for (const x of due) {
      const chance = repairChance(w, w.returnRepairable, a),
        k = soilFactor(w, a);
      a.queue.push({
        ...x.packet,
        kind: 'dechet',
        dirt: soil(w, w.returnDirty * k, w.returnVeryDirty * k),
        reusable: chance >= 1 || (chance > 0 && nextRandom(w) < chance), // pas de tirage à 0 ou 100 %
      });
      // il remplace un déchet neuf : sinon une boucle qui marche gonfle sans fin jusqu'au débordement
      a.credit -= 1;
      w.log.push({ t: w.time, ev: 'emit' }); // un objet rendu est ré-émis : garde l'indice ≤ 100 %
    }
  }
  for (const a of w.actors) if (on(a)) processActor(w, a);
  const level = garageLevel(w),
    pending = (a: Actor) => (a.kind === 'quartier' ? a.queue : a.out).length;
  // les plus pleins envoient d'abord : un quartier ancien ne confisque pas les places
  for (const a of [...w.actors].sort((x, y) => pending(y) - pending(x)))
    if (on(a)) dispatch(w, a, 1 + GARAGE.load * level);
  advance(w, ROUTE_SPEED * (1 + GARAGE.speed * level));
  for (const a of w.actors) {
    if (a.kind !== 'quartier') continue;
    a.overflowT = a.queue.length >= ACTOR_DEFS.quartier.capacity ? a.overflowT + DT : 0;
    if (a.overflowT > OVERFLOW_LIMIT) w.over = 'debordement';
  }
  for (const a of w.actors) if (on(a)) w.budget -= ACTOR_DEFS[a.kind].upkeep * DT;
  if (w.budget < 0 && !w.over) w.over = 'faillite';
  w.log = w.log.filter(l => inWindow(w, l.t));
  w.cash = w.cash.filter(c => inWindow(w, c.t));
  w.time += DT;
}
