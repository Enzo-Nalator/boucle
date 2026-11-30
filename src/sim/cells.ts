/**
 * Grille fine (« mini-cases ») d'un scénario : tout s'aimante sur ses points, un bâtiment couvre 3 × 3 cases et une
 * route une case de large. Les cases sont centrées sur les multiples de `w.grid` ; sans grille (null), placement libre.
 */
import { project } from './geo';
import type { Actor, Pt, World } from './types';

/** Côté de l'emprise d'un bâtiment, en cases. */
export const FOOTPRINT = 3;

/** Point de grille le plus proche (le point tel quel sans grille). */
export const snapPt = (w: World, p: Pt): Pt =>
  w.grid ? { x: Math.round(p.x / w.grid) * w.grid, y: Math.round(p.y / w.grid) * w.grid } : { x: p.x, y: p.y };

/** Le point p tombe-t-il dans l'emprise (3 × 3 cases) d'un bâtiment centré en c ? */
export const inFootprint = (g: number, c: Pt, p: Pt): boolean =>
  Math.abs(p.x - c.x) < (FOOTPRINT * g) / 2 && Math.abs(p.y - c.y) < (FOOTPRINT * g) / 2;

/** Points de la polyligne tous les `step` px, bouts compris. */
function samples(points: Pt[], step: number): Pt[] {
  const out: Pt[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/**
 * Pourquoi un bâtiment ne peut pas se poser en c (déjà aimanté) : emprise qui chevauche un autre bâtiment, ou une
 * route qui ne passe pas par son centre (sur son centre, il s'y raccorde). null si la place est libre.
 */
export function footprintRefusal(w: World, c: Pt): string | null {
  const g = w.grid!;
  if (w.actors.some(a => Math.abs(a.x - c.x) < FOOTPRINT * g && Math.abs(a.y - c.y) < FOOTPRINT * g))
    return 'Pas la place : un bâtiment occupe déjà ces cases';
  const onRoad = w.routes.some(r => project(c, r.points).dist < 1);
  if (!onRoad && w.routes.some(r => samples(r.points, g / 2).some(p => inFootprint(g, c, p))))
    return 'Une route passe ici : centre le bâtiment dessus, ou décale-le';
  return null;
}

/** Un tracé neuf traverse-t-il l'emprise d'un bâtiment qui n'est pas à l'un de ses bouts ? */
export function crossesBuilding(w: World, points: Pt[]): boolean {
  if (!w.grid) return false;
  const g = w.grid,
    ends = [points[0], points[points.length - 1]],
    atEnd = (a: Actor) => ends.some(e => Math.hypot(e.x - a.x, e.y - a.y) < 1);
  const others = w.actors.filter(a => !atEnd(a));
  return samples(points, g / 2).some(p => others.some(a => inFootprint(g, a, p)));
}
