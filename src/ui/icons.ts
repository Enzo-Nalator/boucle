import type { ActorKind } from '../sim/types';
import type { Tool } from './store.svelte';

const STROKE = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const ACTION_SVG: Record<'route' | 'upgrade' | 'renovate' | 'priority' | 'delete' | 'demolish', string> = {
  route: `<path d="M4 18 L12 18 L20 10" ${STROKE} stroke-width="3"/>`,
  upgrade: `<path d="M12 20 V5 M6 11 L12 5 L18 11" ${STROKE} stroke-width="3"/>`,
  renovate: `<path d="M19 12 A7 7 0 1 1 15 5.7 M19 4 V9 H14" ${STROKE} stroke-width="3"/>`,
  priority: '<path d="M12 4 V14 M12 19 V19.5" fill="none" stroke-width="3.5" stroke-linecap="round"/>',
  demolish: `<path d="M3 20 V11 L9 6 L12 9 L10 12 L13 15 L11 20 Z" stroke-width="1"/><path d="M15 5 L21 11 M21 5 L15 11" ${STROKE} stroke-width="2.5"/><path d="M15 20 L17 15 L20 20 Z" stroke-width="1"/>`,
  delete: `<path d="M6 6 L18 18 M18 6 L6 18" ${STROKE} stroke-width="3"/>`,
};

/** Pictogrammes « ville » des acteurs (viewBox 24×24), en phase avec le rendu du jeu. */
const BUILDING_SVG: Record<ActorKind, string> = {
  quartier: '<polygon points="12,3 21,11 3,11"/><rect x="5" y="11" width="14" height="9"/>',
  tri: '<rect x="3" y="9" width="18" height="11"/><rect x="5" y="3" width="4" height="6"/><rect x="12" y="5" width="4" height="4"/>',
  recycleur: '<rect x="3" y="9" width="18" height="11"/><rect x="5" y="3" width="4" height="6"/>',
  fabricant: '<polygon points="3,20 3,8 9,12 9,8 15,12 15,8 21,12 21,20"/>',
  reparateur: '<polygon points="12,3 21,11 3,11"/><rect x="5" y="11" width="14" height="9"/>',
  decharge: '<polygon points="2,20 12,4 22,20"/>',
  garage: '<path fill-rule="evenodd" d="M2 10 L12 4 L22 10 V20 H2 Z M7 12 H17 V20 H7 Z"/>',
  bureau:
    '<rect x="3" y="5" width="11" height="16"/><circle cx="18" cy="11" r="4"/><rect x="17" y="14" width="2" height="7"/>',
  atelier:
    '<path d="M14.5 3a5 5 0 0 0-4.6 6.9L3 16.8 7.2 21l6.9-6.9A5 5 0 0 0 21 9.5l-3 3-3.5-1-1-3.5 3-3a5 5 0 0 0-2-.5z"/>',
  ressourcerie:
    '<rect x="3" y="3" width="18" height="3"/><rect x="3" y="7" width="18" height="4"/><path fill-rule="evenodd" d="M4 12 H20 V21 H4 Z M13 14 H17 V21 H13 Z M6 14 H11 V18 H6 Z"/>',
  ambassade:
    '<polygon points="2,9 12,3 22,9"/><rect x="4" y="10" width="3" height="8"/><rect x="10.5" y="10" width="3" height="8"/><rect x="17" y="10" width="3" height="8"/><rect x="2" y="19" width="20" height="2"/>',
  // Trizzycle
  incinerateur:
    '<rect x="3" y="10" width="13" height="10"/><rect x="15" y="5" width="4" height="15"/><polygon points="14,4 20,4 17,0"/>',
  composteur:
    '<rect x="3" y="11" width="18" height="9"/><circle cx="9" cy="7" r="4"/><circle cx="15.5" cy="6.5" r="3"/>',
  dechetterie:
    '<rect x="2" y="18" width="20" height="2"/><polygon points="2,9 8,9 7,17 3,17"/><polygon points="9,6 15,6 14,17 10,17"/><polygon points="16,9 22,9 21,17 17,17"/>',
};
export const actorIcon = (kind: ActorKind): string => BUILDING_SVG[kind];

export function toolIcon(tool: Tool): string {
  return tool.startsWith('place:')
    ? actorIcon(tool.slice('place:'.length) as ActorKind)
    : ACTION_SVG[tool as keyof typeof ACTION_SVG];
}
