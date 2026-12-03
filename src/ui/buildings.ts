import type { ActorKind, Res } from '../sim/types';

/** Matières en CSS (mêmes teintes que RES_COLOR du rendu Phaser). */
export const RES_CSS: Record<Res, string> = {
  plastique: '#3ba7ff',
  verre: '#2fbf8a',
  metal: '#8a94a6',
  bio: '#e08a1e',
  papier: '#d9c84a',
  jaune: '#ffd000',
  gris: '#55585f',
  encombrant: '#9b5de5',
};

export const RES_NAME: Record<Res, string> = {
  plastique: 'Plastique',
  verre: 'Verre',
  metal: 'Métal',
  bio: 'Bio',
  papier: 'Papier',
  jaune: 'Bac jaune',
  gris: 'Ordures',
  encombrant: 'Encombrants',
};

const BASE: Record<ActorKind, string> = {
  quartier: '#fde8c8',
  tri: '#dcd3ff',
  recycleur: '#e3e6ec',
  fabricant: '#ffe9a8',
  reparateur: '#ffd3d3',
  decharge: '#d9cfc4',
  garage: '#d6e4f0',
  ambassade: '#d4efe4',
  ressourcerie: '#f6d6ec',
  atelier: '#ffd8a8',
  bureau: '#cfeef5',
  incinerateur: '#f3d0c4',
  composteur: '#dcefc4',
  dechetterie: '#e6dcf5',
};

const r = (x: number, y: number, w: number, h: number, c: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const t = (c: string, ...p: number[]) =>
  `<polygon points="${p[0]},${p[1]} ${p[2]},${p[3]} ${p[4]},${p[5]}" fill="${c}"/>`;
const house = (x: number, y: number, s: number, wall: string, roof: string) =>
  r(x - s, y - s * 0.2, 2 * s, s * 1.2, wall) +
  t(roof, x - s * 1.2, y - s * 0.2, x + s * 1.2, y - s * 0.2, x, y - s * 1.2) +
  r(x - s * 0.2, y + s * 0.35, s * 0.4, s * 0.65, '#8a5a3c');

/** Bâtiment centré sur (0, 0), dans une pastille de rayon 30 : même dessin que le jeu (WorldView). */
function building(kind: ActorKind, res: Res): string {
  switch (kind) {
    case 'quartier':
      return house(-9, 3, 8, '#fff4e0', '#d9663e') + house(10, 7, 7, '#f6d9a8', '#4e7fc4');
    case 'tri':
      return (
        r(-17, -6, 34, 20, '#7d6bd6') +
        r(-12, -16, 7, 10, '#5b4cb0') +
        r(2, -12, 7, 6, '#5b4cb0') +
        r(-17, 8, 34, 4, '#3d3566') +
        [-9, 0, 9].map(x => `<circle cx="${x}" cy="1" r="2.5" fill="#fff"/>`).join('')
      );
    case 'recycleur':
      return (
        r(-17, -6, 34, 20, RES_CSS[res]) +
        r(-13, -17, 8, 11, '#5b6068') +
        r(-17, -8, 34, 4, 'rgba(43,47,54,.35)') +
        '<circle cx="3" cy="5" r="6" fill="none" stroke="#fff" stroke-width="3"/>' +
        t('#fff', 3, -1, 8, -4, 8, 2)
      );
    case 'fabricant':
      return (
        r(-17, -4, 34, 18, '#c0623e') +
        [0, 1, 2].map(i => t('#9c4a2c', -17 + 11.3 * i, -4, -5.7 + 11.3 * i, -4, -17 + 11.3 * i, -16)).join('') +
        r(-5, 4, 10, 10, '#ffe9a8')
      );
    case 'reparateur':
      return house(0, 3, 12, '#fff4e0', '#d23c3c') + r(-2.5, -2, 5, 14, '#fff') + r(-7, 2.5, 14, 5, '#fff');
    case 'decharge':
      return (
        t('#8b7d70', -20, 14, 20, 14, 0, -14) +
        t('#6e6258', -4, 14, 20, 14, 6, -2) +
        [
          [-8, 8],
          [5, 4],
          [10, 11],
          [-2, 11],
        ]
          .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#4a423b"/>`)
          .join('')
      );
    case 'garage':
      return (
        r(-17, -6, 34, 20, '#4e7fc4') +
        t('#35598c', -20, -6, 20, -6, 0, -16) +
        r(-10, -1, 20, 15, '#dfe6ee') +
        [0, 1, 2, 3].map(i => r(-10, 1 + 3.5 * i, 20, 1.2, '#9aa0a6')).join('')
      );
    case 'ambassade':
      return (
        r(-16, -2, 32, 14, '#f4efe2') +
        [0, 1, 2, 3].map(i => r(-13 + 8.5 * i, -2, 3, 14, '#d2c9b3')).join('') +
        r(-18, 12, 36, 3, '#9aa0a6') +
        r(-17, -5, 34, 3, '#2f8f6a') +
        t('#2f8f6a', -19, -5, 19, -5, 0, -15) +
        r(-1, -24, 1.5, 9, '#2b2f36') +
        t('#3bb273', 0.5, -24, 9, -21.5, 0.5, -19)
      );
    case 'ressourcerie':
      return (
        r(-16, -4, 32, 18, '#fff4e0') +
        r(-17, -13, 34, 3, '#2b2f36') +
        [0, 1, 2, 3].map(i => r(-18 + 9 * i, -10, 9, 6, i % 2 ? '#fff' : '#b83280')).join('') +
        r(-12, 1, 13, 8, '#9fd3e6') +
        r(4, 2, 8, 12, '#8a5a3c') +
        r(-1.5, -22, 3, 8, '#b83280') +
        r(-4, -19.5, 8, 3, '#b83280')
      );
    case 'atelier':
      return (
        r(-16, -4, 32, 18, '#5b6068') +
        r(-18, -8, 36, 4, '#2b2f36') +
        r(-7, 3, 14, 11, '#dfe6ee') +
        '<circle cx="0" cy="-14" r="8" fill="#f08c00"/><circle cx="0" cy="-14" r="3.5" fill="#fff"/>'
      );
    case 'bureau':
      return (
        r(-16, -12, 22, 26, '#3d5a80') +
        [0, 1, 2].flatMap(i => [0, 1].map(j => r(-13 + 9 * j, -8 + 7 * i, 6, 4, '#dfe6ee'))).join('') +
        r(11, 2, 3, 12, '#8a5a3c') +
        '<circle cx="12.5" cy="-2" r="7" fill="#3bb273"/>'
      );
    case 'incinerateur': // usine de briques, cheminée, four rougeoyant, flamme
      return (
        r(-17, -4, 34, 18, '#8c4a3a') +
        r(6, -22, 6, 18, '#5b6068') +
        t('#f08c00', 4, -22, 14, -22, 9, -29) +
        r(-12, 3, 9, 11, '#f2c94c')
      );
    case 'composteur': // bac en lattes de bois, pousses vertes
      return (
        r(-16, -2, 32, 16, '#8a5a3c') +
        [0, 1, 2].map(i => r(-16, 1 + 5 * i, 32, 1.5, '#6b4428')).join('') +
        '<circle cx="-5" cy="-8" r="6" fill="#3bb273"/><circle cx="6" cy="-10" r="5" fill="#2f9e44"/>'
      );
    case 'dechetterie': // quai et trois bennes : encombrants, ordures, ferraille
      return (
        r(-19, 9, 38, 5, '#9aa0a6') +
        r(-18, -3, 11, 12, '#9b5de5') +
        r(-5.5, -8, 11, 17, '#55585f') +
        r(7, -3, 11, 12, '#8a94a6')
      );
  }
}

/** Élément SVG (viewBox 0 0 100 100) d'un acteur : pastille + bâtiment. */
export const buildingSvg = (kind: ActorKind, res: Res = 'plastique'): string =>
  `<g transform="translate(50 50) scale(1.55)"><circle r="30" fill="${BASE[kind]}" stroke="#fff" stroke-width="3"/>${building(kind, res)}</g>`;

/** Camion vu de côté, centré sur (0, 0), roulant vers +x : à placer dans un groupe animé (rotate="auto"). */
export const truckSvg = (color: string, dirty = false): string =>
  `<rect x="-9" y="-5.5" width="18" height="11" fill="#2b2f36"/><rect x="-8" y="-4.5" width="12" height="9" fill="${color}"/><rect x="5" y="-3" width="3" height="6" fill="#dfe6ee"/>` +
  (dirty ? '<circle cx="-2" r="2.4" fill="#5a3214"/>' : '');

export type SlotItem = {
  res: Res;
  kind?: 'dechet' | 'matiere' | 'objet';
  dirt?: 0 | 1 | 2;
  stuck?: boolean;
  reusable?: boolean;
};

/** Cases de stockage (mêmes règles que le jeu), centrées en x = 0, haut à y = 0 ; 6 colonnes, n cases au total. */
export function slotsSvg(items: SlotItem[], n = 12): string {
  const COLS = 6,
    STEP = 10,
    x0 = -(COLS * STEP - 2) / 2,
    rows = Math.ceil(n / COLS);
  let out = `<rect x="${x0 - 3}" y="-3" width="${COLS * STEP + 1}" height="${rows * STEP + 4}" rx="5" fill="#fff" fill-opacity=".9"/>`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i % COLS) * STEP + 4,
      cy = Math.floor(i / COLS) * STEP + 4,
      p = items[i];
    if (!p) {
      out += `<rect x="${cx - 4}" y="${cy - 4}" width="8" height="8" fill="#e3e3e3"/>`;
      continue;
    }
    const c = RES_CSS[p.res],
      k = p.kind ?? 'dechet';
    out +=
      k === 'dechet'
        ? `<rect x="${cx - 4}" y="${cy - 4}" width="8" height="8" fill="${c}"/>`
        : k === 'matiere'
          ? `<circle cx="${cx}" cy="${cy}" r="4.4" fill="${c}"/>`
          : `<polygon points="${cx - 4.7},${cy + 4} ${cx + 4.7},${cy + 4} ${cx},${cy - 4.7}" fill="${c}"/>`;
    if (p.dirt === 1) out += `<circle cx="${cx}" cy="${cy}" r="2.4" fill="#5a3214"/>`;
    else if (p.dirt === 2)
      out += `<circle cx="${cx}" cy="${cy}" r="4" fill="#fff"/><path d="M${cx - 2.5} ${cy - 2.5}l5 5M${cx - 2.5} ${cy + 2.5}l5 -5" stroke="#5a3214" stroke-width="2"/>`;
    else if (p.reusable) out += `<path d="M${cx - 3} ${cy}h6M${cx} ${cy - 3}v6" stroke="#fff" stroke-width="2"/>`;
    if (p.stuck)
      out += `<rect x="${cx - 5.2}" y="${cy - 5.2}" width="10.4" height="10.4" fill="none" stroke="#e5484d" stroke-width="2"/>`;
  }
  return out;
}

/** Panneau d'alerte « ! » centré sur (0, 0). */
export const warnSvg = (): string =>
  '<polygon points="-12,10 12,10 0,-13" fill="#ffcc00"/><rect x="-1.5" y="-6" width="3" height="9" fill="#2b2f36"/><circle cy="6.5" r="1.8" fill="#2b2f36"/>';
