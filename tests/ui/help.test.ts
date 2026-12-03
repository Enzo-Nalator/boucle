import { describe, expect, it } from 'vitest';
import { ACTOR_DEFS } from '../../src/sim/defs';
import { FABRICATE_REVENUE, RECYCLE_REVENUE } from '../../src/sim/defs';
import { MAX_LEVEL, RENOVATE_COST, UPGRADE_RATIO } from '../../src/sim/world';
import type { ActorKind } from '../../src/sim/types';
import {
  ACTOR_INFO,
  ACTOR_ORDER,
  ALL_TOOLS,
  HELP_PAGES,
  actorNumber,
  actorStats,
  toolGroups,
  toolInfo,
  toolLabel,
} from '../../src/ui/help';
import { MISSION_1 } from '../../src/scenarios';

const KINDS: ActorKind[] = [
  'quartier',
  'tri',
  'recycleur',
  'fabricant',
  'reparateur',
  'decharge',
  'garage',
  'ambassade',
  'ressourcerie',
  'atelier',
  'bureau',
];

describe('ACTOR_INFO', () => {
  it('décrit chaque acteur avec un nom et un rôle', () => {
    for (const k of KINDS) {
      expect(ACTOR_INFO[k].name.length).toBeGreaterThan(2);
      expect(ACTOR_INFO[k].role.length).toBeGreaterThan(20);
    }
  });
});

describe('fiches d’acteur', () => {
  it('chaque acteur annonce son entrée et sa sortie', () => {
    for (const k of KINDS) {
      expect(ACTOR_INFO[k].inputs.length).toBeGreaterThan(2);
      expect(ACTOR_INFO[k].outputs.length).toBeGreaterThan(2);
    }
  });

  it('numérote les 11 acteurs de 01 à 11 dans l’ordre du jeu', () => {
    expect(ACTOR_ORDER).toHaveLength(11);
    expect(ACTOR_ORDER.map(actorNumber).at(-1)).toBe('11');
  });

  it('formate les chiffres du simulateur en français', () => {
    expect(actorStats('recycleur')).toEqual({
      capacity: 'file 8',
      rate: '0,8 / s',
      cost: '30 €',
      upkeep: '0,24 € / s',
    });
    expect(actorStats('quartier').cost).toBe('offert');
    expect(actorStats('decharge').capacity).toBe('file illimitée');
    expect(actorStats('decharge').upkeep).toBe('sans entretien');
  });
});

describe('revenus affichés', () => {
  it('le recycleur et le fabricant citent les revenus du simulateur, à part du rôle', () => {
    expect(ACTOR_INFO.recycleur.money).toContain(`${RECYCLE_REVENUE} € par paquet`);
    expect(ACTOR_INFO.fabricant.money).toContain(`${String(FABRICATE_REVENUE).replace('.', ',')} € par objet`);
    for (const k of KINDS) expect(ACTOR_INFO[k].role).not.toContain('€');
  });

  it('avec l’urbanisme, la fiche dit si le bâtiment gêne ou aide les quartiers proches', () => {
    expect(toolInfo('place:decharge', true, true).text).toContain('gêne beaucoup');
    expect(toolInfo('place:reparateur', true, true).text).toContain('bon voisin');
    expect(toolInfo('place:decharge', true, false).text).not.toContain('Urbanisme');
    expect(toolInfo('place:garage', true, true).text).not.toContain('Urbanisme');
  });

  it('sans argent (missions 1 et 2), aucune infobulle ne parle d’euros', () => {
    for (const t of ALL_TOOLS) if (t !== 'upgrade') expect(toolInfo(t, false).text).not.toContain('€');
    expect(toolInfo('place:recycleur', true).text).toContain(`${RECYCLE_REVENUE} €`);
  });
});

describe('toolInfo', () => {
  it('donne un titre et un texte à chaque outil de la barre', () => {
    expect(ALL_TOOLS).toHaveLength(16);
    expect(new Set(ALL_TOOLS).size).toBe(ALL_TOOLS.length);
    for (const t of ALL_TOOLS) {
      const i = toolInfo(t);
      expect(i.title.length).toBeGreaterThan(2);
      expect(i.text.length).toBeGreaterThan(10);
    }
  });

  it('donne à chaque outil un nom court, pour l’afficher sous son bouton', () => {
    for (const t of ALL_TOOLS) expect(toolLabel(t).length).toBeGreaterThan(2);
    expect([toolLabel('place:atelier'), toolLabel('delete')]).toEqual(['Maintenance', 'Effacer']);
  });

  it('range les outils par famille ; une mission peut limiter les bâtiments', () => {
    expect(toolGroups().map(g => g.name)).toEqual(['Routes', 'Traitement', 'Élimination', 'Soutien', 'Actions']);
    expect(toolGroups().flatMap(g => g.tools)).toEqual(ALL_TOOLS);
    const m1 = toolGroups(MISSION_1.build);
    expect(m1.find(g => g.name === 'Traitement')!.tools).toEqual(['place:recycleur', 'place:fabricant']);
    expect(m1.find(g => g.name === 'Soutien')!.tools).toEqual(['place:ambassade']);
    expect(m1.at(-1)!.tools).toContain('upgrade'); // les actions restent
    expect(toolGroups(undefined, ['upgrade']).at(-1)!.tools).not.toContain('upgrade'); // outil caché par la mission
  });

  it("un outil de placement annonce sa famille, le rôle de l'acteur et son coût réel", () => {
    const i = toolInfo('place:tri');
    expect(i.title).toBe('Placer : centre de tri');
    expect(i.text).toMatch(/^Traitement : /);
    expect(i.text).toContain(ACTOR_INFO.tri.role);
    expect(i.text).toContain(`Coût : ${ACTOR_DEFS.tri.cost} €`);
  });

  it('améliorer et rénover affichent les coûts du simulateur', () => {
    expect(toolInfo('upgrade').text).toContain(`${UPGRADE_RATIO * 100} %`);
    expect(toolInfo('upgrade').text).toContain(`niveau ${MAX_LEVEL}`);
    expect(toolInfo('renovate').text).toContain(`${RENOVATE_COST} €`);
  });
});

describe('HELP_PAGES', () => {
  it('a au moins 4 pages avec un titre et du contenu', () => {
    expect(HELP_PAGES.length).toBeGreaterThanOrEqual(4);
    for (const p of HELP_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect((p.paragraphs?.length ?? 0) + (p.actors?.length ?? 0) + (p.tools?.length ?? 0)).toBeGreaterThan(0);
    }
  });

  it('la page « Lire le plateau » a un paragraphe par repère numéroté (4)', () => {
    const board = HELP_PAGES.find(p => p.layout === 'board');
    expect(board?.paragraphs).toHaveLength(4);
  });

  it('chaque page a une mise en page connue', () => {
    expect(HELP_PAGES.map(p => p.layout)).toEqual([
      'goal',
      'board',
      'routes',
      'suivi',
      'actors',
      'actors',
      'tools',
      'tips',
    ]);
  });

  it('donne à chaque page un mot géant de fond, tous différents', () => {
    const words = HELP_PAGES.map(p => p.backdrop);
    for (const w of words) expect(w.length).toBeGreaterThan(3);
    expect(new Set(words).size).toBe(words.length);
  });

  it('présente chacun des 11 acteurs sur exactement une page', () => {
    const seen = HELP_PAGES.flatMap(p => p.actors ?? []);
    expect([...seen].sort()).toEqual([...KINDS].sort());
  });

  it('présente tous les outils sur la page des outils', () => {
    const tools = HELP_PAGES.flatMap(p => p.tools ?? []);
    expect([...tools].sort()).toEqual([...ALL_TOOLS].sort());
  });
});
