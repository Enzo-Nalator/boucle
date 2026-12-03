<script lang="ts">
  import { ACTOR_DEFS } from '../sim/defs';
  import type { ActorKind } from '../sim/types';
  import { RES_CSS, RES_NAME } from './buildings';
  import { toolGroups, toolInfo, toolLabel } from './help';
  import { toolIcon } from './icons';
  import ToolCard from './ToolCard.svelte';
  import { ui } from './store.svelte';
  import { tooltip } from './tipAction';

  const money = $derived(!ui.hidden.includes('money'));
  const groups = $derived(
    toolGroups(ui.build ?? undefined, ui.hidden.includes('upgrade') ? ['upgrade'] : [], ui.bacs).map(g => ({
      name: g.name,
      tools: g.tools.map(tool => ({
        tool,
        label: toolInfo(tool, true, false, ui.bacs).title,
        cost: tool.startsWith('place:') ? ACTOR_DEFS[tool.slice('place:'.length) as ActorKind].cost : undefined,
      })),
    })),
  );
  /** Matière du prochain recycleur : le choix du joueur, sinon la première qui n'en a pas. */
  const res = $derived(ui.pick ?? (ui.materials.find(m => !m.covered) ?? ui.materials[0])?.res);
</script>

{#if ui.screen === 'play'}
  <nav class="bar" aria-label="Outils">
    {#if ui.tool === 'place:recycleur'}
      <div class="picker" role="group" aria-label="Matière du recycleur" data-no-build>
        <span>Recycleur de :</span>
        {#each ui.materials as m (m.res)}
          <button type="button" class="res" aria-pressed={res === m.res} onclick={() => (ui.pick = m.res)}>
            <i style="background:{RES_CSS[m.res]}"></i>{RES_NAME[m.res]}{m.covered ? ' ✓' : ''}
          </button>
        {/each}
      </div>
    {/if}
    <!-- tout le bloc arrête le clic, espaces compris : on ne construit pas sous la barre -->
    <div class="tools" data-no-build>
      {#each groups as g, i (g.name)}
        <!-- une famille par panneau, son nom au-dessus -->
        <div class="group" role="group" aria-labelledby="tool-group-{i}">
          <span class="title" id="tool-group-{i}">{g.name}</span>
          <div class="row">
            {#each g.tools as t (t.tool)}
              <button
                type="button"
                aria-label={t.label}
                aria-describedby="boucle-tip"
                aria-pressed={ui.tool === t.tool}
                onclick={() => (ui.tool = ui.tool === t.tool ? 'route' : t.tool)}
                class:named={ui.show.names}
                use:tooltip={toolInfo(t.tool, money, ui.urbanisme, ui.bacs)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">{@html toolIcon(t.tool)}</svg>
                {#if ui.show.names}<span class="name">{toolLabel(t.tool, ui.bacs)}</span>{/if}
                {#if money && t.cost !== undefined}<span class="cost">{t.cost}</span>{/if}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <!-- la fiche de l'outil choisi, juste au-dessus de la barre, quelle que soit sa hauteur -->
    <ToolCard />
  </nav>
{/if}

<style>
  .bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 8px;
  }
  .tools {
    pointer-events: auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-end;
    gap: 6px; /* la barre complète tient sur 800 px */
  }
  .group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 3px 4px 4px;
    border-radius: 14px;
    background: rgba(43, 47, 54, 0.14);
  }
  .title {
    font:
      700 11px system-ui,
      sans-serif;
    color: #2b2f36;
    white-space: nowrap;
  }
  .row {
    display: flex;
    gap: 4px;
  }
  button {
    pointer-events: auto;
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    min-height: 52px;
    padding: 0;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #f4f1ea;
    color: #2b2f36;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid #1d6fd6;
    outline-offset: 2px;
    box-shadow: 0 0 0 2px #f4f1ea;
  }
  button[aria-pressed='true'] {
    background: #2b2f36;
    color: #f4f1ea;
  }
  .picker {
    pointer-events: auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 6px;
    font:
      700 14px system-ui,
      sans-serif;
    color: #2b2f36;
  }
  .res {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 12px;
    font: inherit;
  }
  .res i {
    width: 16px;
    height: 16px;
    border: 1.5px solid #fff;
  }
  svg {
    width: 28px;
    height: 28px;
    fill: currentColor;
    stroke: currentColor;
  }
  .cost {
    position: absolute;
    right: 3px;
    bottom: 1px;
    font:
      700 11px system-ui,
      sans-serif;
  }
  /* avec le nom dessous : le prix passe en haut à droite */
  .named {
    padding: 4px 5px 3px;
  }
  .named .cost {
    top: 1px;
    bottom: auto;
    font-size: 10px;
  }
  .name {
    margin-top: 1px;
    font:
      700 10px system-ui,
      sans-serif;
    white-space: nowrap;
  }
</style>
