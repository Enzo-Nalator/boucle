import { VERY_DIRTY_RATIO } from '../sim/defs';
import { NEW_BACS } from '../sim/bacs';
import { nextRandom } from '../sim/rng';
import { breakDown, step } from '../sim/step';
import { circularityIndex } from '../sim/metrics';
import {
  measure,
  type Feature,
  type Note,
  type Objective,
  type ObjectiveState,
  type StageEvent,
} from '../sim/objectives';
import { addPiece, applyCommand, createWorld, refusal } from '../sim/world';
import { infini, type Scenario } from '../scenarios';
import { distToPolyline } from '../sim/geo';
import type { Command, Pt, Res, World } from '../sim/types';
import { MAP_H, MAP_W, type MapId } from '../sim/maps';

export type NextEvent = {
  /** Secondes restantes. */
  in: number;
  /** `panne` : le tick n'apporte rien d'autre qu'une panne. */
  kind: 'quartier' | 'matiere' | 'contamination' | 'emission' | 'panne';
  /** Matière qui arrive (kind `matiere`). */
  res?: Res;
  /** Un bâtiment tombera aussi en panne. */
  outage: boolean;
};

export type Endless = {
  world: World;
  step(cmds: Command[]): void;
  score(): { time: number; index: number };
  /** Le prochain événement du directeur ; null si la partie est finie. */
  nextEvent(): NextEvent | null;
  /** Objectifs du palier en cours et où en est le joueur (vide hors campagne). */
  objectives(): ObjectiveState[];
  /** Palier en cours (à partir de 0) et nombre de paliers. */
  stage(): { index: number; count: number };
  /** Fenêtres d'explication à montrer (le temps est en pause pendant ce temps) ; la file est vidée. */
  notes(): Note[];
  /** Notions encore cachées par la mission. */
  hidden(): Feature[];
  /** Le joueur a choisi cet outil dans la barre (objectifs « choisir un outil »). */
  use(tool: string): void;
};

// Calendrier du directeur (données) : un tick toutes les TICK s, événements en cycle.
export const TICK = 60;
const EPS = 1e-6; // tolérance sur w.time (cumul de DT flottants)
export const OUTAGE_FROM = 300;
export const NEW_RES: Res[] = ['metal', 'bio', 'papier'];
/** Prochaine matière (Boucle !) ou prochain bac (Trizzycle) à arriver ; undefined : il n'y en a plus. */
const newRes = (w: World): Res | undefined => (w.bacs ? NEW_BACS : NEW_RES).find(x => !w.activeRes.includes(x));
export const CONTAMINATION_STEP = 0.05,
  CONTAMINATION_MAX = 0.4,
  EMIT_FACTOR = 1.2;
export const MAX_QUARTIERS = 7;
/** Zone d'apparition : marge pour le HUD, la barre d'outils et les cases sous les bâtiments. */
export const SPAWN = { x0: 80, x1: MAP_W - 80, y0: 90, y1: MAP_H - 110 };

/**
 * Pose un quartier à un endroit au hasard (sec, loin des autres, hors des routes). Les écarts exigés se relâchent
 * si la carte se remplit.
 */
function spawnQuartier(w: World): boolean {
  for (let i = 0; i < 300; i++) {
    const p: Pt = {
      x: Math.round(SPAWN.x0 + nextRandom(w) * (SPAWN.x1 - SPAWN.x0)),
      y: Math.round(SPAWN.y0 + nextRandom(w) * (SPAWN.y1 - SPAWN.y0)),
    };
    const apart = i < 100 ? 260 : i < 200 ? 160 : 90;
    if (w.actors.some(a => Math.hypot(a.x - p.x, a.y - p.y) < (a.kind === 'quartier' ? apart : 90))) continue;
    if (i < 200 && w.routes.some(r => distToPolyline(p, r.points) < 45)) continue;
    if (applyCommand(w, { type: 'place', kind: 'quartier', ...p })) return true;
  }
  const p = roomFor(w); // le hasard a raté : la première place libre, s'il y en a une
  return !!p && applyCommand(w, { type: 'place', kind: 'quartier', ...p });
}
/** Première place libre pour un quartier en balayant la zone d'apparition, sans hasard ; null : la carte est pleine. */
export function roomFor(w: World): Pt | null {
  for (let y = SPAWN.y0; y <= SPAWN.y1; y += 30)
    for (let x = SPAWN.x0; x <= SPAWN.x1; x += 30)
      if (
        !w.actors.some(a => Math.hypot(a.x - x, a.y - y) < 90) &&
        !refusal(w, { type: 'place', kind: 'quartier', x, y })
      )
        return { x, y };
  return null;
}
const CYCLE = ['quartier', 'matiere', 'contamination', 'emission'] as const;

/** Monde de départ d'un scénario : ses bâtiments et ses routes sont offerts. */
function build(seed: number, scenario: Scenario): World {
  const w = createWorld(seed, scenario.map);
  w.budget = Infinity;
  for (const { locked, ...a } of scenario.actors) {
    if (!applyCommand(w, { type: 'place', ...a })) throw new Error(`scénario ${scenario.id} : ${a.kind} refusé`);
    if (locked) w.actors[w.actors.length - 1].locked = true;
  }
  for (const r of scenario.roads) addPiece(w, r.points, r.locked);
  w.budget = scenario.budget;
  Object.assign(w.prices, scenario.prices);
  if (scenario.res) w.activeRes = [...scenario.res];
  Object.assign(w, scenario.set);
  if (scenario.quartiers === 'random') spawnQuartier(w);
  return w;
}

export function createRun(seed: number, scenario: Scenario): Endless {
  const world = build(seed, scenario);
  const slots = scenario.quartiers === 'random' ? null : scenario.quartiers;
  let tick = 0,
    slot = 0;
  const full = () =>
    slots ? slot >= slots.length : world.actors.filter(a => a.kind === 'quartier').length >= MAX_QUARTIERS;
  /** Plus de place sur la carte : le quartier attendu ne vient pas, les quartiers existants produisent plus à la place. */
  const crowded = () => !slots && !full() && !roomFor(world);
  const real = <K extends string>(kind: K) => (kind === 'quartier' && crowded() ? 'emission' : kind);
  const arrive = () => {
    if (!slots) return void spawnQuartier(world);
    // un emplacement occupé par le joueur est sauté
    while (slot < slots.length && !applyCommand(world, { type: 'place', kind: 'quartier', ...slots[slot++] }));
  };

  // paliers d'objectifs : un objectif atteint le reste ; le palier suivant s'ouvre quand tous le sont
  const stages = scenario.stages,
    reached = new Set<string>(),
    queue: Note[] = [],
    hidden = new Set(scenario.hide ?? []),
    used = new Set<string>();
  let stage = 0,
    opened = 0, // heure d'ouverture du palier en cours
    script: StageEvent[] = []; // ses événements datés pas encore arrivés
  function open(k: number) {
    opened = world.time;
    script = [...(stages[k].events ?? [])].sort((a, b) => a.at - b.at);
    Object.assign(world, stages[k].set);
    for (const f of stages[k].show ?? []) hidden.delete(f);
    queue.push(...stages[k].intro);
  }
  if (stages.length) open(0);
  function progress() {
    while (stage < stages.length) {
      stages[stage].objectives.forEach((o, i) => {
        const key = `${stage}:${i}`;
        if (!shown(o) || reached.has(key) || !measure(world, o, opened, used).done) return;
        reached.add(key);
        if (o.done) queue.push(o.done);
      });
      if (!stages[stage].objectives.every((o, i) => o.bonus || reached.has(`${stage}:${i}`))) return;
      stage++;
      if (stage < stages.length) open(stage);
      else world.over = 'victoire';
    }
  }
  /** Un objectif à `after` n'apparaît qu'à son heure. */
  const shown = (o: Objective) => !o.after || world.time >= opened + o.after - EPS;
  /** Les événements datés du palier dont l'heure est venue. */
  function play() {
    while (script.length && world.time >= opened + script[0].at - EPS) {
      const e = script.shift()!;
      if (e.kind) happen(e.kind, e);
      if (e.note) queue.push(e.note);
    }
  }

  /** Effet d'un événement, du cycle ou daté. */
  function happen(kind: NonNullable<StageEvent['kind']>, e?: StageEvent) {
    const w = world;
    switch (kind) {
      case 'quartier':
        if (crowded()) w.emitRate *= EMIT_FACTOR;
        else if (!full()) arrive();
        break;
      case 'matiere': {
        const r = newRes(w);
        if (r) w.activeRes.push(r);
        break;
      }
      case 'contamination': // les déchets neufs seulement ; les très sales suivent dans la même proportion
        w.contamination = Math.min(CONTAMINATION_MAX, w.contamination + CONTAMINATION_STEP);
        w.veryDirty = Math.min(
          CONTAMINATION_MAX * VERY_DIRTY_RATIO,
          w.veryDirty + CONTAMINATION_STEP * VERY_DIRTY_RATIO,
        );
        break;
      case 'emission':
        w.emitRate *= e?.factor ?? EMIT_FACTOR;
        break;
      case 'panne':
        breakDown(w, e?.count ?? 1, e?.duration);
        break;
    }
  }

  function direct() {
    const w = world;
    happen(CYCLE[tick % CYCLE.length]);
    tick++;
    // le nombre de tirages nextRandom dépend de l'existence d'un acteur non-quartier (déterministe)
    if (w.time >= OUTAGE_FROM - EPS) {
      const others = w.actors.filter(a => a.kind !== 'quartier');
      if (others.length) breakDown(w, 1);
    }
  }

  return {
    world,
    step(cmds) {
      step(world, cmds);
      if (!world.over) progress();
      if (!world.over) play();
      if (scenario.events !== false && !world.over && world.time >= (tick + 1) * TICK - EPS) direct();
    },
    score: () => ({ time: world.time, index: circularityIndex(world) }),
    objectives: () => {
      const k = Math.min(stage, stages.length - 1); // mission gagnée : le dernier palier, tout coché
      const list = stages[k]?.objectives ?? [];
      return list
        .map((o, i) => {
          const m = measure(world, o, opened, used);
          return reached.has(`${k}:${i}`) ? { ...m, value: m.target, done: true } : m;
        })
        .filter((_, i) => shown(list[i]));
    },
    stage: () => ({ index: Math.min(stage, stages.length - 1), count: stages.length }),
    notes: () => queue.splice(0),
    hidden: () => [...hidden],
    use: tool => void used.add(tool),
    nextEvent() {
      if (world.over) return null;
      // un événement daté passe avant le cycle ; une simple fenêtre n'en est pas un
      const e = script.find(x => x.kind);
      if (e?.kind) {
        const res = newRes(world);
        return {
          in: Math.max(0, opened + e.at - world.time),
          kind: real(e.kind),
          ...(e.kind === 'matiere' && res ? { res } : {}),
          outage: false,
        };
      }
      if (scenario.events === false) return null;
      for (let k = tick; ; k++) {
        const at = (k + 1) * TICK,
          kind = CYCLE[k % CYCLE.length],
          res = newRes(world);
        const outage = at >= OUTAGE_FROM - EPS && world.actors.some(a => a.kind !== 'quartier');
        // un événement sans effet (plafond atteint) est sauté ; l'émission, elle, monte toujours
        const idle =
          (kind === 'quartier' && full()) ||
          (kind === 'matiere' && !res) ||
          (kind === 'contamination' && world.contamination >= CONTAMINATION_MAX - EPS);
        if (idle && !outage) continue;
        return {
          in: Math.max(0, at - world.time),
          kind: idle ? 'panne' : real(kind),
          ...(kind === 'matiere' && res ? { res } : {}),
          outage,
        };
      }
    },
  };
}

/** Le mode « Réseau infini » : le scénario vide d'une carte. */
export const createEndless = (seed: number, map: MapId = 'plaine'): Endless => createRun(seed, infini(map));
