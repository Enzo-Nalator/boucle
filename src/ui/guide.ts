/** L'aide et la barre d'outils suivent les règles du mode en cours. */
import { START_BUDGET } from '../sim/defs';
import * as mission1 from '../mission1/help';
import { START_BUDGET as MISSION1_BUDGET } from '../mission1/sim/defs';
import type { ActorKind } from '../mission1/sim/types';
import * as survie from './help';
import type { HelpPage } from './help';
import { ui, type Tool } from './store.svelte';

type Guide = {
  budget: number;
  HELP_PAGES: HelpPage[];
  ACTOR_INFO: Record<string, { name: string; role: string; inputs: string; outputs: string }>;
  ALL_TOOLS: Tool[];
  actorNumber(kind: ActorKind): string;
  actorStats(kind: ActorKind): { capacity: string; rate: string; cost: string; upkeep: string };
  toolInfo(tool: Tool): { title: string; text: string };
  toolCost(tool: Tool): number | undefined;
};

// les fonctions de chaque mode ne reçoivent que ses propres bâtiments (ceux de ses pages et de sa barre)
const GUIDES = {
  survie: { ...survie, budget: START_BUDGET } as unknown as Guide,
  mission1: { ...mission1, budget: MISSION1_BUDGET } as Guide,
};

export const guide = (): Guide => GUIDES[ui.mode];
