import { ACTOR_DEFS, DEMOLISH_REFUND, MIN_ACTOR_DISTANCE, PRICES, REPAIRABLE_SHARE, VERY_DIRTY_RATIO } from './defs';
import { routeLength } from './geo';
import { inWater, MAP_H, MAP_W, MAPS, type MapId } from './maps';
import { investedValue, UPGRADE_RATIO } from './value';
import { addPiece, cleanup, connect, planRoute, removeRoad } from './network';
import type { ActorKind, Command, World } from './types';

export { addPiece, planRoute, routeLength };

const WATER_MARGIN = 28;

export function createWorld(seed: number, map: MapId = 'plaine'): World {
  return {
    map,
    time: 0,
    rng: seed >>> 0,
    nextId: 1,
    budget: MAPS[map].budget,
    actors: [],
    routes: [],
    junctions: [],
    trucks: [],
    activeRes: ['plastique', 'verre'],
    contamination: 0.1,
    veryDirty: 0.1 * VERY_DIRTY_RATIO,
    returnDirty: 0, // un objet rendu revient propre, sauf réglage contraire
    returnVeryDirty: 0,
    dirtEvery: 0,
    since: { dirty: 0, veryDirty: 0 },
    emitRate: 0.5,
    log: [],
    over: null,
    cash: [],
    prices: { ...PRICES },
    earned: 0,
    totals: { recycle: 0, fabricate: 0, repair: 0, dump: 0, clean: 0 },
    byRes: {},
    repairable: REPAIRABLE_SHARE,
    returnRepairable: 1,
    urbanisme: false, // la mission 4 l'allume ; le Réseau infini n'est pas encore équilibré avec
    bacs: false,
  };
}

/** Raison (en clair, pour le joueur) du refus d'une pose ou d'une route ; null si la commande est possible. */
export function refusal(w: World, c: Command): string | null {
  if (c.type === 'place') {
    if (c.x < 0 || c.y < 0 || c.x > MAP_W || c.y > MAP_H) return 'Hors de la carte';
    if (inWater(w.map, c, WATER_MARGIN)) return 'Impossible de construire sur l’eau';
    if (w.actors.some(a => Math.hypot(a.x - c.x, a.y - c.y) < MIN_ACTOR_DISTANCE))
      return 'Trop près d’un autre bâtiment';
    if (w.budget < ACTOR_DEFS[c.kind].cost) return 'Pas assez d’argent';
  }
  if (c.type === 'route') {
    const plan = planRoute(w, c.from, c.to);
    if (plan.error) return plan.error;
    if (w.budget < plan.cost) return `Pas assez d’argent (${Math.ceil(plan.cost)} €)`;
  }
  if (c.type === 'demolish') {
    const a = w.actors.find(x => x.id === c.id);
    if (a?.kind === 'quartier') return 'On ne démolit pas un quartier';
    if (a?.locked) return 'Ce bâtiment ne peut pas être démoli';
  }
  if (c.type === 'removeRoute' && w.routes.find(r => r.id === c.id)?.locked)
    return 'Cette route ne peut pas être supprimée';
  return null;
}

export { UPGRADE_RATIO };

/** Argent investi dans un bâtiment de niveau `level` : achat + améliorations payées. */
export const buildingValue = (kind: ActorKind, level: number): number => investedValue(ACTOR_DEFS[kind].cost, level);

/** Prix de l'amélioration d'un bâtiment depuis `level`. */
export const upgradeCost = (kind: ActorKind, level: number): number =>
  Math.round(buildingValue(kind, level) * UPGRADE_RATIO);

export const RENOVATE_COST = 50,
  MAX_LEVEL = 3;

function leak(w: World, n: number) {
  for (let i = 0; i < n; i++) w.log.push({ t: w.time, ev: 'leak' });
}

/** true si appliquée ; refus => false et monde inchangé (tout est vérifié avant mutation). */
export function applyCommand(w: World, c: Command): boolean {
  switch (c.type) {
    case 'place': {
      if (refusal(w, c)) return false;
      w.budget -= ACTOR_DEFS[c.kind].cost;
      w.actors.push({
        id: w.nextId++,
        kind: c.kind,
        x: c.x,
        y: c.y,
        ...(c.res ? { res: c.res } : {}),
        level: 1,
        queue: [],
        out: [],
        credit: 0,
        offlineUntil: 0,
        overflowT: 0,
        returns: [],
        priority: 0,
      });
      connect(w, w.actors[w.actors.length - 1]); // posé sur une route : il y est raccordé
      return true;
    }
    case 'route': {
      if (refusal(w, c)) return false;
      const plan = planRoute(w, c.from, c.to);
      w.budget -= plan.cost;
      for (const piece of plan.pieces) addPiece(w, piece);
      cleanup(w);
      return true;
    }
    case 'removeRoute': {
      if (!w.routes.some(r => r.id === c.id) || refusal(w, c)) return false;
      removeRoad(w, c.id);
      cleanup(w);
      return true;
    }
    case 'upgrade': {
      const a = w.actors.find(x => x.id === c.id);
      if (!a || a.kind === 'quartier' || a.kind === 'decharge' || a.level >= MAX_LEVEL) return false;
      const price = upgradeCost(a.kind, a.level);
      if (w.budget < price) return false;
      w.budget -= price;
      a.level += 1;
      return true;
    }
    case 'priority': {
      const a = w.actors.find(x => x.id === c.id);
      if (!a || a.kind === 'quartier') return false;
      a.priority = (a.priority + 1) % 3;
      return true;
    }
    case 'demolish': {
      const a = w.actors.find(x => x.id === c.id);
      if (!a || refusal(w, c)) return false;
      leak(w, a.queue.length + a.out.length + w.trucks.reduce((n, t) => n + (t.to === a.id ? t.load.length : 0), 0));
      w.trucks = w.trucks.filter(t => t.to !== a.id);
      w.budget += buildingValue(a.kind, a.level) * DEMOLISH_REFUND;
      w.actors.splice(w.actors.indexOf(a), 1);
      // les routes qui passaient par lui restent ; ses impasses disparaissent
      w.junctions.push({ id: a.id, x: a.x, y: a.y });
      cleanup(w);
      return true;
    }
    case 'renovate': {
      const a = w.actors.find(x => x.id === c.id);
      if (!a || w.budget < RENOVATE_COST) return false;
      w.budget -= RENOVATE_COST;
      leak(w, a.queue.length + a.out.length);
      a.queue = [];
      a.out = [];
      return true;
    }
  }
}
