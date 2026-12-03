import Phaser from 'phaser';
import type { Actor, Packet, Pt, Route, World } from '../sim/types';
import { degrees } from '../sim/network';
import { ACTOR_BASE, actorLabel, GREY, GRASS, INK, RES_COLOR, ROAD } from './theme';
import { levelPips, pointAt } from './layout';
import { ACTOR_DEFS } from '../sim/defs';
import { inWater, MAP_H, MAP_W, MAPS } from '../sim/maps';
import { Pops } from './pops';
import { neighborly, nuisance } from '../sim/urba';
import { RES_NAME } from '../ui/buildings';

const R = 30; // rayon de la pastille : sert aussi à la détection du toucher
const WHITE = 0xffffff,
  DIRT = 0x5a3214;
const ROAD_W = 22, // deux voies
  LANE = 5.5;
const RING_IN = R + 3, // file d'attente : des cases en arc autour de la pastille, ouvert en bas pour le nom
  RING_OUT = R + 11,
  RING_FROM = (150 * Math.PI) / 180, // de 150° à 390° (sens horaire, 0 = à droite) : 240° par-dessus
  RING_SWEEP = (240 * Math.PI) / 180,
  STUCK_SHOW = 1.5, // secondes avant d'afficher qu'un paquet est coincé
  POP_TIME = 1.2; // durée (s) d'un « +4 € » au-dessus d'un bâtiment
/** Emprise dessinée d'un bâtiment posé en p (monde) : pastille, puis au plus 2 rangées de cases et son nom dessous. */
export const buildingBox = (p: { x: number; y: number }) => ({
  left: p.x - R,
  right: p.x + R,
  top: p.y - RING_OUT,
  bottom: p.y + R + 30,
});

export const vec = (pts: { x: number; y: number }[]): Phaser.Math.Vector2[] =>
  pts.map(p => new Phaser.Math.Vector2(p.x, p.y));
type G = Phaser.GameObjects.Graphics;

const rect = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1) =>
  g.fillStyle(c, a).fillRect(x, y, w, h);
const tri = (g: G, c: number, ...p: number[]) => g.fillStyle(c, 1).fillTriangle(p[0], p[1], p[2], p[3], p[4], p[5]);

function house(g: G, x: number, y: number, s: number, wall: number, roof: number) {
  rect(g, x - s, y - s * 0.2, 2 * s, s * 1.2, wall);
  tri(g, roof, x - s * 1.2, y - s * 0.2, x + s * 1.2, y - s * 0.2, x, y - s * 1.2);
  rect(g, x - s * 0.2, y + s * 0.35, s * 0.4, s * 0.65, 0x8a5a3c);
}

/** Bâtiment de chaque acteur, centré sur (x, y), tenant dans la pastille. */
function building(g: G, a: Actor) {
  const { x, y } = a;
  switch (a.kind) {
    case 'quartier':
      house(g, x - 9, y + 3, 8, 0xfff4e0, 0xd9663e);
      house(g, x + 10, y + 7, 7, 0xf6d9a8, 0x4e7fc4);
      break;
    case 'tri':
      rect(g, x - 17, y - 6, 34, 20, 0x7d6bd6);
      rect(g, x - 12, y - 16, 7, 10, 0x5b4cb0);
      rect(g, x + 2, y - 12, 7, 6, 0x5b4cb0);
      rect(g, x - 17, y + 8, 34, 4, 0x3d3566);
      for (let i = 0; i < 3; i++) g.fillStyle(0xffffff, 1).fillCircle(x - 9 + 9 * i, y + 1, 2.5);
      break;
    case 'recycleur': {
      const c = a.res ? RES_COLOR[a.res] : GREY;
      rect(g, x - 17, y - 6, 34, 20, c);
      rect(g, x - 13, y - 17, 8, 11, 0x5b6068);
      rect(g, x - 17, y - 8, 34, 4, INK, 0.35);
      g.lineStyle(3, WHITE, 1).strokeCircle(x + 3, y + 5, 6); // anneau : « recyclage »
      tri(g, WHITE, x + 3, y - 1, x + 8, y - 4, x + 8, y + 2);
      break;
    }
    case 'fabricant':
      rect(g, x - 17, y - 4, 34, 18, 0xc0623e);
      for (let i = 0; i < 3; i++)
        tri(g, 0x9c4a2c, x - 17 + 11.3 * i, y - 4, x - 5.7 + 11.3 * i, y - 4, x - 17 + 11.3 * i, y - 16);
      rect(g, x - 5, y + 4, 10, 10, 0xffe9a8);
      break;
    case 'reparateur':
      house(g, x, y + 3, 12, 0xfff4e0, 0xd23c3c);
      rect(g, x - 2.5, y - 2, 5, 14, WHITE);
      rect(g, x - 7, y + 2.5, 14, 5, WHITE);
      break;
    case 'garage': // toit, porte à lames
      rect(g, x - 17, y - 6, 34, 20, 0x4e7fc4);
      tri(g, 0x35598c, x - 20, y - 6, x + 20, y - 6, x, y - 16);
      rect(g, x - 10, y - 1, 20, 15, 0xdfe6ee);
      for (let i = 0; i < 4; i++) rect(g, x - 10, y + 1 + 3.5 * i, 20, 1.2, 0x9aa0a6);
      break;
    case 'ambassade': // fronton, colonnes, drapeau
      rect(g, x - 16, y - 2, 32, 14, 0xf4efe2);
      for (let i = 0; i < 4; i++) rect(g, x - 13 + 8.5 * i, y - 2, 3, 14, 0xd2c9b3);
      rect(g, x - 18, y + 12, 36, 3, 0x9aa0a6);
      rect(g, x - 17, y - 5, 34, 3, 0x2f8f6a);
      tri(g, 0x2f8f6a, x - 19, y - 5, x + 19, y - 5, x, y - 15);
      rect(g, x - 1, y - 24, 1.5, 9, INK);
      tri(g, 0x3bb273, x + 0.5, y - 24, x + 9, y - 21.5, x + 0.5, y - 19);
      break;
    case 'ressourcerie': // boutique : auvent rayé, vitrine, porte, enseigne ✚
      rect(g, x - 16, y - 4, 32, 18, 0xfff4e0);
      rect(g, x - 17, y - 13, 34, 3, INK);
      for (let i = 0; i < 4; i++) rect(g, x - 18 + 9 * i, y - 10, 9, 6, i % 2 ? WHITE : 0xb83280);
      rect(g, x - 12, y + 1, 13, 8, 0x9fd3e6);
      rect(g, x + 4, y + 2, 8, 12, 0x8a5a3c);
      rect(g, x - 1.5, y - 22, 3, 8, 0xb83280);
      rect(g, x - 4, y - 19.5, 8, 3, 0xb83280);
      break;
    case 'atelier': // atelier gris, porte à lames, rouage orange
      rect(g, x - 16, y - 4, 32, 18, 0x5b6068);
      rect(g, x - 18, y - 8, 36, 4, INK);
      rect(g, x - 7, y + 3, 14, 11, 0xdfe6ee);
      g.fillStyle(0xf08c00, 1).fillCircle(x, y - 14, 8);
      g.fillStyle(WHITE, 1).fillCircle(x, y - 14, 3.5);
      break;
    case 'bureau': // immeuble de bureaux et arbre : on planifie la ville
      rect(g, x - 16, y - 12, 22, 26, 0x3d5a80);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) rect(g, x - 13 + 9 * j, y - 8 + 7 * i, 6, 4, 0xdfe6ee);
      rect(g, x + 11, y + 2, 3, 12, 0x8a5a3c);
      g.fillStyle(0x3bb273, 1).fillCircle(x + 12.5, y - 2, 7);
      break;
    case 'incinerateur': // usine de briques, cheminée, four rougeoyant, flamme
      rect(g, x - 17, y - 4, 34, 18, 0x8c4a3a);
      rect(g, x + 6, y - 22, 6, 18, 0x5b6068);
      tri(g, 0xf08c00, x + 4, y - 22, x + 14, y - 22, x + 9, y - 29);
      rect(g, x - 12, y + 3, 9, 11, 0xf2c94c);
      break;
    case 'composteur': // bac en lattes de bois, pousses vertes
      rect(g, x - 16, y - 2, 32, 16, 0x8a5a3c);
      for (let i = 0; i < 3; i++) rect(g, x - 16, y + 1 + 5 * i, 32, 1.5, 0x6b4428);
      g.fillStyle(0x3bb273, 1).fillCircle(x - 5, y - 8, 6);
      g.fillStyle(0x2f9e44, 1).fillCircle(x + 6, y - 10, 5);
      break;
    case 'dechetterie': // quai et trois bennes : encombrants, ordures, ferraille
      rect(g, x - 19, y + 9, 38, 5, 0x9aa0a6);
      rect(g, x - 18, y - 3, 11, 12, RES_COLOR.encombrant);
      rect(g, x - 5.5, y - 8, 11, 17, RES_COLOR.gris);
      rect(g, x + 7, y - 3, 11, 12, RES_COLOR.metal);
      break;
    case 'decharge':
      tri(g, 0x8b7d70, x - 20, y + 14, x + 20, y + 14, x, y - 14);
      tri(g, 0x6e6258, x - 4, y + 14, x + 20, y + 14, x + 6, y - 2);
      for (const [dx, dy] of [
        [-8, 8],
        [5, 4],
        [10, 11],
        [-2, 11],
      ])
        g.fillStyle(0x4a423b, 1).fillCircle(x + dx, y + dy, 2);
      break;
  }
}

/** Case en portion d'anneau, entre les rayons r0 et r1 et les angles a0 et a1. */
function sector(
  g: G,
  x: number,
  y: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  c: number,
  a: number,
  outline = 0,
) {
  // polygone explicite (arc extérieur, puis intérieur à rebours) : toutes les cases ont exactement la même forme
  const N = 6,
    pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const t = a0 + ((a1 - a0) * i) / N;
    pts.push(new Phaser.Math.Vector2(x + r1 * Math.cos(t), y + r1 * Math.sin(t)));
  }
  for (let i = N; i >= 0; i--) {
    const t = a0 + ((a1 - a0) * i) / N;
    pts.push(new Phaser.Math.Vector2(x + r0 * Math.cos(t), y + r0 * Math.sin(t)));
  }
  if (outline) g.lineStyle(outline, c, a).strokePoints(pts, true, true);
  else g.fillStyle(c, a).fillPoints(pts, true, true);
}

/** Marque d'un déchet : point brun = sale, croix brune sur fond blanc = très sale, croix blanche = réutilisable. */
function mark(g: G, p: Packet, x: number, y: number, alpha: number) {
  if (p.dirt === 1) g.fillStyle(DIRT, alpha).fillCircle(x, y, 2.4);
  else if (p.dirt === 2) {
    g.fillStyle(WHITE, alpha).fillCircle(x, y, 4);
    g.lineStyle(2, DIRT, alpha)
      .lineBetween(x - 2.5, y - 2.5, x + 2.5, y + 2.5)
      .lineBetween(x - 2.5, y + 2.5, x + 2.5, y - 2.5);
  } else if (p.kind === 'dechet' && p.reusable) plus(g, x, y, alpha);
}

/** Camion sur la voie de droite ; la caisse a la couleur de la matière (une bande par paquet s'il en porte plusieurs). */
function truck(g: G, r: Route, d: number, dir: 1 | -1, load: Packet[]) {
  const here = pointAt(r.points, d),
    back = pointAt(r.points, d - 2),
    front = pointAt(r.points, d + 2);
  const ang = Math.atan2((front.y - back.y) * dir, (front.x - back.x) * dir),
    c = Math.cos(ang),
    s = Math.sin(ang);
  const at = (u: number, v: number) =>
    new Phaser.Math.Vector2(here.x - s * LANE + 1.1 * (u * c - v * s), here.y + c * LANE + 1.1 * (u * s + v * c));
  const box = (u0: number, u1: number, v: number, col: number) =>
    g.fillStyle(col, 1).fillPoints([at(u0, -v), at(u1, -v), at(u1, v), at(u0, v)], true);
  const n = Math.min(load.length, 4);
  box(-9, 5, 4.8, 0x2b2f36); // contour
  for (let k = 0; k < n; k++) box(-8 + (12 * k) / n, -8 + (12 * (k + 1)) / n, 3.8, RES_COLOR[load[k].res]); // caisse
  box(4, 9, 3.8, 0x2b2f36); // cabine
  box(5, 8, 2.4, 0xdfe6ee);
  const m = at(-2, 0);
  if (load.length === 1) mark(g, load[0], m.x, m.y, 1);
}

/** Croix blanche : déchet réutilisable, un réparateur peut le prendre. */
function plus(g: G, x: number, y: number, alpha: number) {
  g.fillStyle(WHITE, alpha)
    .fillRect(x - 3, y - 1, 6, 2)
    .fillRect(x - 1, y - 3, 2, 6);
}

export class WorldView {
  private g: G;
  private labels = new Map<number, Phaser.GameObjects.Text>();
  /** Secondes de panne restantes, au centre du bâtiment. */
  private timers = new Map<number, Phaser.GameObjects.Text>();
  private pops: Pops;
  constructor(private scene: Phaser.Scene) {
    this.pops = new Pops(scene);
    this.g = scene.add.graphics();
    scene.cameras.main.setBackgroundColor(GRASS);
  }

  private water(w: World) {
    const g = this.g,
      v = this.scene.cameras.main.worldView,
      // l'eau qui touche le bord de la carte continue jusqu'au bord de l'écran : rien ne laisse croire qu'on la contourne
      x0 = Math.min(0, v.x) - 40,
      y0 = Math.min(0, v.y) - 40,
      x1 = Math.max(MAP_W, v.right) + 40,
      y1 = Math.max(MAP_H, v.bottom) + 40;
    const rects = MAPS[w.map].water.map(r => {
      const left = r.x <= 0 ? x0 : r.x,
        top = r.y <= 0 ? y0 : r.y,
        right = r.x + r.w >= MAP_W ? x1 : r.x + r.w,
        bottom = r.y + r.h >= MAP_H ? y1 : r.y + r.h;
      return { x: left, y: top, w: right - left, h: bottom - top };
    });
    const wet = (x: number, y: number) => rects.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    // berges, puis l'eau, puis les vagues : des rectangles qui se touchent forment une seule étendue
    for (const r of rects) g.fillStyle(0xf2e2b0, 1).fillRoundedRect(r.x - 7, r.y - 7, r.w + 14, r.h + 14, 24);
    for (const r of rects) g.fillStyle(0x6cc4ee, 1).fillRoundedRect(r.x, r.y, r.w, r.h, 18);
    g.lineStyle(3, WHITE, 0.55);
    for (let y = 30 + 55 * Math.floor((y0 - 30) / 55); y < y1; y += 55)
      for (let x = 18 + ((y / 55) % 2) * 20 + 70 * Math.floor((x0 - 18) / 70); x < x1; x += 70)
        if (wet(x - 10, y - 20) && wet(x + 38, y + 10))
          g.lineBetween(x, y, x + 14, y - 5).lineBetween(x + 14, y - 5, x + 28, y);
  }

  /** Garde-corps en bois sur les tronçons de route au-dessus de l'eau. */
  private bridge(w: World, points: Pt[], len: number, half: number) {
    for (let d = 0; d < len; d += 5) {
      const p = pointAt(points, d);
      if (!inWater(w.map, p)) continue;
      const q = pointAt(points, d + 2),
        a = Math.atan2(q.y - p.y, q.x - p.x),
        nx = -Math.sin(a) * half,
        ny = Math.cos(a) * half;
      this.g
        .fillStyle(0x8a5a3c, 1)
        .fillCircle(p.x + nx, p.y + ny, 3.5)
        .fillCircle(p.x - nx, p.y - ny, 3.5);
    }
  }

  /** Carrefour : feu tricolore ; les camions y ralentissent, dans les deux sens. */
  private crossing(p: Pt) {
    const g = this.g;
    g.fillStyle(0xf0a030, 1).fillCircle(p.x, p.y, 13);
    g.fillStyle(INK, 1).fillRoundedRect(p.x - 5, p.y - 10, 10, 20, 3);
    g.fillStyle(0xe5484d, 1).fillCircle(p.x, p.y - 5.5, 2.6);
    g.fillStyle(0xffcc00, 1).fillCircle(p.x, p.y, 2.6);
    g.fillStyle(0x4caf50, 1).fillCircle(p.x, p.y + 5.5, 2.6);
  }

  /** Toutes les bordures d'abord, puis les chaussées : les embranchements se raccordent sans couture. */
  private roads(w: World) {
    const g = this.g;
    for (const [width, color] of [
      [ROAD_W + 4, 0x6b7078],
      [ROAD_W, ROAD],
    ] as const)
      for (const r of w.routes) {
        g.lineStyle(width, color, 1).strokePoints(vec(r.points));
        for (const p of r.points) g.fillStyle(color, 1).fillCircle(p.x, p.y, width / 2);
      }
    g.lineStyle(2, WHITE, 0.9); // ligne centrale pointillée
    for (const r of w.routes)
      for (let d = 6; d + 8 < r.length; d += 18) {
        const a = pointAt(r.points, d),
          b = pointAt(r.points, d + 8);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
  }

  /** `money` faux : pas de « +4 € » au-dessus des bâtiments ; `buildings` faux : pas de nom sous eux. */
  draw(w: World, { money = true, buildings = true } = {}): void {
    const g = this.g;
    g.clear();
    this.water(w);
    this.roads(w);
    for (const r of w.routes) this.bridge(w, r.points, r.length, ROAD_W / 2 + 3);
    const byId = new Map(w.routes.map(r => [r.id, r]));
    for (const t of w.trucks) truck(g, byId.get(t.road)!, t.d, t.dir, t.load);
    const deg = degrees(w);
    for (const j of w.junctions) if ((deg.get(j.id) ?? 0) >= 3) this.crossing(j);
    for (const a of w.actors) this.actor(a, w, buildings);
    this.pops.draw(money ? w.cash : [], w.time, id => {
      const a = w.actors.find(x => x.id === id);
      return a && { x: a.x, y: a.y - R - 6 };
    });
    for (const texts of [this.labels, this.timers])
      for (const [id, t] of texts)
        if (!w.actors.some(a => a.id === id)) {
          t.destroy(); // bâtiment démoli ou partie relancée
          texts.delete(id);
        }
  }

  private label(a: Actor, bacs: boolean): Phaser.GameObjects.Text {
    const name = actorLabel(a.kind, bacs),
      text = a.kind === 'recycleur' && a.res ? `${name} ${RES_NAME[a.res].toLowerCase()}` : name;
    let t = this.labels.get(a.id);
    if (t && t.text !== text) t.setText(text); // identifiants réutilisés d'une partie à l'autre
    if (!t) {
      t = this.scene.add
        .text(0, 0, text, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#2b2f36',
        })
        .setOrigin(0.5);
      this.labels.set(a.id, t);
    }
    return t;
  }

  private actor(a: Actor, w: World, details: boolean) {
    const time = w.time;
    const g = this.g,
      off = a.offlineUntil > time,
      alpha = off ? 0.35 : 1,
      now = this.scene.time.now;
    const cap = ACTOR_DEFS[a.kind].capacity;
    const items = [...a.queue, ...a.out],
      // places : une file d'entrée et une de sortie de `cap` chacune (un quartier et une décharge n'ont que la première)
      room = a.kind === 'quartier' || a.kind === 'decharge' ? cap : 2 * cap,
      f = cap && cap < 1e6 ? Math.min(1, items.length / room) : 0, // remplissage, tel que l'arc le montre
      danger = a.kind === 'quartier' && f >= 0.8,
      stuck = items.some(p => (p.stuck ?? 0) > STUCK_SHOW), // personne de relié n'en veut
      // sortie pleine de paquets sans preneur : le bâtiment ne traite plus rien, son entrée est bloquée aussi
      jammed = cap > 0 && a.out.length >= cap && a.out.some(p => (p.stuck ?? 0) > STUCK_SHOW);

    g.fillStyle(INK, 0.15 * alpha).fillEllipse(a.x, a.y + R * 0.8, R * 2, R * 0.5);
    if (danger) g.lineStyle(5, 0xe5484d, 0.35 + 0.5 * Math.sin(now / 120) ** 2).strokeCircle(a.x, a.y, RING_OUT + 4);
    // bord de la pastille : rouge si le bâtiment est saturé, orange s'il est rempli à plus des deux tiers, blanc sinon
    const edge = f >= 1 ? 0xe5484d : f > 0.66 ? 0xf08c00 : WHITE;
    g.fillStyle(ACTOR_BASE[a.kind], alpha).fillCircle(a.x, a.y, R);
    g.lineStyle(edge === WHITE ? 3 : 5, edge, alpha).strokeCircle(a.x, a.y, R);
    building(g, a);
    if (off) g.fillStyle(WHITE, 0.55).fillCircle(a.x, a.y, R);
    if (a.kind === 'quartier' && w.urbanisme) {
      // urbanisme : ✚ vert si un réparateur est proche
      if (neighborly(w, a) > 0.01) {
        const bx = a.x - R + 4,
          by = a.y + R - 8; // en bas à gauche, sous le panneau pollution
        g.fillStyle(0x2f9e44, 1).fillCircle(bx, by, 8);
        rect(g, bx - 1.5, by - 5, 3, 10, WHITE);
        rect(g, bx - 5, by - 1.5, 10, 3, WHITE);
      }
    }

    // file d'attente : une case par place, en arc autour de la pastille, de la couleur de la matière
    const show = cap > 0; // les cases restent toujours visibles
    if (show) {
      const n = cap >= 1e6 ? Math.min(24, Math.max(12, items.length)) : room, // la décharge n'a pas de limite
        step = RING_SWEEP / n,
        gap = Math.min(0.05, step * 0.2);
      for (let i = 0; i < n; i++) {
        const p = items[i],
          a0 = RING_FROM + i * step + gap / 2,
          a1 = a0 + step - gap;
        sector(g, a.x, a.y, RING_IN, RING_OUT, a0, a1, p ? RES_COLOR[p.res] : 0xe3e3e3, alpha);
        if (p?.dirt) sector(g, a.x, a.y, RING_IN, RING_IN + 3, a0, a1, 0x5a3214, alpha); // sale : liseré brun
        // contour blanc comme la pastille ; rouge si personne de relié ne veut de ce paquet
        const lost = !!p && (jammed || (p.stuck ?? 0) > STUCK_SHOW);
        sector(g, a.x, a.y, RING_IN, RING_OUT, a0, a1, lost ? 0xe5484d : WHITE, alpha, lost ? 2.5 : 1.5);
      }
    }
    const labelY = a.y + R + 4;

    // niveau : pastilles dorées en bas, dans le rond (elles ne cachent pas les cases de l'arc)
    const pips = levelPips(a.level);
    for (let i = 0; i < pips; i++) {
      const px = a.x + (i - (pips - 1) / 2) * 9,
        py = a.y + R - 7;
      g.fillStyle(0xf5b800, alpha).fillCircle(px, py, 4).lineStyle(1.5, INK, alpha).strokeCircle(px, py, 4);
    }

    // priorité : drapeaux bleus en haut à gauche
    for (let i = 0; i < a.priority; i++)
      g.fillStyle(0x1d6fd6, alpha).fillTriangle(
        a.x - R + 9 * i,
        a.y - R - 6,
        a.x - R + 9 * i,
        a.y - R + 6,
        a.x - R + 9 * i + 8,
        a.y - R,
      );

    // urbanisme : panneau violet « pollution » si le quartier est gêné, en face du « ! », par-dessus les cases
    if (a.kind === 'quartier' && w.urbanisme) {
      if (nuisance(w, a) > 0.01) {
        const x = a.x - R * 0.8,
          y = a.y - R * 0.9;
        g.fillStyle(0x8a5cc2, 1).fillTriangle(x - 12, y + 10, x + 12, y + 10, x, y - 13);
        g.fillStyle(WHITE, 1)
          .fillCircle(x - 4, y + 4, 3.2)
          .fillCircle(x + 1, y + 1, 4)
          .fillCircle(x + 5, y + 5, 2.6)
          .fillRect(x - 4, y + 4, 9, 3.4); // nuage de fumée
      }
    }
    // alerte : panneau « ! » qui bat, quand un paquet n'a personne pour le traiter (ses cases sont cerclées de rouge)
    if (stuck) {
      const k = 1 + 0.08 * Math.sin(now / 150),
        x = a.x + R * 0.8,
        y = a.y - R * 0.9;
      g.fillStyle(0xffcc00, 1).fillTriangle(x - 12 * k, y + 10 * k, x + 12 * k, y + 10 * k, x, y - 13 * k);
      g.fillStyle(INK, 1)
        .fillRect(x - 1.5, y - 6, 3, 9)
        .fillCircle(x, y + 6.5, 1.8);
    }

    const t = this.label(a, w.bacs)
      .setPosition(a.x, labelY + 7.5)
      .setAlpha(alpha)
      .setVisible(details);
    if (details) g.fillStyle(WHITE, 0.85 * alpha).fillRoundedRect(a.x - t.width / 2 - 5, labelY, t.width + 10, 15, 7.5);

    // panne : le temps qui reste, sur une pastille sombre au centre
    let c = this.timers.get(a.id);
    if (off && !c) {
      c = this.scene.add
        .text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(0.5);
      this.timers.set(a.id, c);
    }
    if (c) {
      c.setVisible(off);
      if (off) {
        c.setText(`${Math.ceil(a.offlineUntil - time)} s`).setPosition(a.x, a.y);
        g.fillStyle(INK, 0.85).fillRoundedRect(a.x - c.width / 2 - 6, a.y - 10, c.width + 12, 20, 10);
      }
    }
  }
}
