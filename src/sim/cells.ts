/**
 * Grille fine (« mini-cases ») d'un scénario : tout s'aimante sur ses points (multiples de `w.grid`), un bâtiment
 * occupe un carré de FOOTPRINT px et les routes vont droit ou à 45° d'un point de grille à l'autre, comme dans Mini
 * Metro. Sans grille (null), placement libre.
 */
import { project } from './geo';
import type { Actor, Pt, World } from './types';

/** Côté de l'emprise d'un bâtiment, en px : celui de sa pastille, quelle que soit la finesse de la grille. */
export const FOOTPRINT = 60;

/** Point de grille le plus proche (le point tel quel sans grille). */
export const snapPt = (w: World, p: Pt): Pt =>
  w.grid ? { x: Math.round(p.x / w.grid) * w.grid, y: Math.round(p.y / w.grid) * w.grid } : { x: p.x, y: p.y };

/** Moitié de la largeur dessinée d'une route, en px. */
const ROAD_HALF = 11;

/** Une route passant en p toucherait-elle le bâtiment centré en c (son emprise, plus la demi-largeur de chaussée) ? */
const touches = (c: Pt, p: Pt): boolean =>
  Math.abs(p.x - c.x) < FOOTPRINT / 2 + ROAD_HALF && Math.abs(p.y - c.y) < FOOTPRINT / 2 + ROAD_HALF;

/**
 * Projection de p sur une route, ramenée sur un point de grille de cette route (ses tronçons vont droit ou à 45°
 * entre points de grille) : on s'y branche sans sortir de la grille. Sans grille : la projection exacte.
 */
export function gridProject(w: World, p: Pt, points: Pt[]): Pt & { d: number; dist: number } {
  if (!w.grid) return project(p, points);
  const g = w.grid;
  let best = project(p, points),
    bd = Infinity,
    run = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      len = Math.hypot(b.x - a.x, b.y - a.y),
      sx = Math.sign(b.x - a.x),
      sy = Math.sign(b.y - a.y),
      n2 = sx * sx + sy * sy, // 1 tout droit, 2 à 45°
      step = Math.sqrt(n2) * g; // d'un point de grille au suivant le long du tronçon
    if (n2) {
      const k = Math.max(
          0,
          Math.min(Math.floor(len / step + 1e-9), Math.round(((p.x - a.x) * sx + (p.y - a.y) * sy) / (n2 * g))),
        ),
        c = { x: a.x + k * sx * g, y: a.y + k * sy * g },
        dist = Math.hypot(c.x - p.x, c.y - p.y);
      if (dist < bd) [best, bd] = [{ ...c, d: run + k * step, dist }, dist];
    }
    run += len;
  }
  return best;
}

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
 * Pourquoi un bâtiment ne peut pas se poser en c (déjà aimanté) : emprise qui chevauche un autre bâtiment, ou route
 * trop proche (jamais de bâtiment sur la chaussée ; on le relie en traçant une route). null si la place est libre.
 */
export function footprintRefusal(w: World, c: Pt): string | null {
  const g = w.grid!;
  if (w.actors.some(a => Math.abs(a.x - c.x) < FOOTPRINT && Math.abs(a.y - c.y) < FOOTPRINT))
    return 'Pas la place : un bâtiment occupe déjà ces cases';
  if (w.routes.some(r => samples(r.points, g / 2).some(p => touches(c, p))))
    return 'Trop près de la route : décale le bâtiment';
  return null;
}

/** Un tracé neuf passe-t-il sur ou contre un bâtiment qui n'est pas à l'un de ses bouts ? */
export function crossesBuilding(w: World, points: Pt[]): boolean {
  if (!w.grid) return false;
  const g = w.grid,
    ends = [points[0], points[points.length - 1]],
    atEnd = (a: Actor) => ends.some(e => Math.hypot(e.x - a.x, e.y - a.y) < 1);
  const others = w.actors.filter(a => !atEnd(a));
  return samples(points, g / 2).some(p => others.some(a => touches(a, p)));
}
