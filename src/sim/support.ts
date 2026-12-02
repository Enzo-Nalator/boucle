import type { ActorKind, World } from './types';

/** Niveau du meilleur bâtiment (de soutien) de ce type, en service et relié à une route ; 0 sans. */
export const bestLevel = (w: World, kind: ActorKind): number =>
  Math.max(
    0,
    ...w.actors
      .filter(a => a.kind === kind && a.offlineUntil <= w.time && w.routes.some(r => r.a === a.id || r.b === a.id))
      .map(a => a.level),
  );
