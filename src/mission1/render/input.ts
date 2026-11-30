import type { Actor, Command, Pt, Res, World } from '../sim/types';
import type { Tool } from '../../ui/store.svelte';
import { cellAt } from './layout';
import { ACTOR_DEFS, SELL_REFUND } from '../sim/defs';
import { buildingValue, MAX_LEVEL, RENOVATE_COST, upgradeCost } from '../sim/world';

export const actorAt = (w: World, p: Pt): Actor | null => {
  const { c, r } = cellAt(p);
  return w.actors.find(a => a.c === c && a.r === r) ?? null;
};

/** Glisser avec l'outil route : de la case de départ à celle d'arrivée (la simulation choisit le coude et juge). */
export const roadCommand = (from: Pt, to: Pt): Command => ({ type: 'road', from: cellAt(from), to: cellAt(to) });

/** Appui : outil + point → commande éventuelle (la route se trace au glisser, voir roadCommand). */
export function tapCommand(tool: Tool, p: Pt, w: World, pick: Res | null = null): Command | null {
  const { c, r } = cellAt(p);
  if (tool.startsWith('place:')) {
    const kind = tool.slice(6) as Extract<Command, { type: 'place' }>['kind'];
    if (kind !== 'recycleur') return { type: 'place', kind, c, r };
    // la matière choisie par le joueur, sinon la première qui n'a pas encore de recycleur
    const taken = new Set(w.actors.filter(a => a.kind === 'recycleur').map(a => a.res));
    const res = pick ?? w.activeRes.find(x => !taken.has(x)) ?? w.activeRes[0];
    return { type: 'place', kind, c, r, res };
  }
  if (tool === 'delete') return w.roads.some(x => x.c === c && x.r === r) ? { type: 'removeRoad', c, r } : null;
  const a = actorAt(w, p);
  return a && (tool === 'upgrade' || tool === 'renovate' || tool === 'sell') ? { type: tool, id: a.id } : null;
}

const euros = (v: number) => `${String(v).replace('.', ',')} €`;

/** Ce que ferait un appui, à afficher au survol : texte avec le prix payé ou rendu ; `ok` faux si c'est refusé. */
export function hoverInfo(w: World, c: Command): { text: string; ok: boolean } | null {
  const no = (text: string) => ({ text, ok: false }),
    yes = (text: string) => ({ text, ok: true }),
    pay = (price: number, text: string) =>
      w.budget < price ? no(`Pas assez d’argent (${euros(price)})`) : yes(`${text} : −${euros(price)}`);
  if (c.type === 'removeRoad') return yes('Retirer cette case : gratuit, rien de remboursé');
  if (!('id' in c)) return null;
  const a = w.actors.find(x => x.id === c.id);
  if (!a) return null;
  switch (c.type) {
    case 'upgrade':
      if (!ACTOR_DEFS[a.kind].cost || a.kind === 'decharge') return no('Pas d’amélioration pour ce bâtiment');
      if (a.level >= MAX_LEVEL) return no('Niveau maximum');
      return pay(upgradeCost(a.kind, a.level), `Niveau ${a.level + 1}`);
    case 'renovate':
      return pay(RENOVATE_COST, 'Vider les files');
    case 'sell': {
      if (a.kind === 'quartier') return no('On ne vend pas un quartier');
      // ce que la vente rapporte, et ce qu'elle fait perdre
      const lost =
        a.queue.length + a.out.length + w.trucks.filter(t => t.to === a.id).reduce((n, t) => n + t.load.length, 0);
      return yes(
        `Vendre : +${euros(buildingValue(a.kind, a.level) * SELL_REFUND)}` +
          (lost ? ` · ${lost} paquet${lost > 1 ? 's perdus' : ' perdu'}` : ''),
      );
    }
  }
}
