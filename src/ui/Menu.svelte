<script lang="ts">
  import { MAP_H, MAP_IDS, MAP_W, MAPS } from '../sim/maps';
  import Help from './Help.svelte';
  import { CAMPAIGN } from '../scenarios';
  import { objectiveText } from '../sim/objectives';
  import { ui } from './store.svelte';
  let { onstart }: { onstart: () => void } = $props();
  const focus = (el: HTMLElement, on = true) => {
    if (on) el.focus();
  };

  let campaign = $state(false);
  /** Mission choisie dans la grille : d'abord la première pas encore réussie. */
  let chosen = $state<string | null>(null);
  const mission = $derived(
    CAMPAIGN.find(m => m.id === chosen) ?? CAMPAIGN.find(m => !ui.completed.includes(m.id)) ?? CAMPAIGN[0],
  );
  const number = (id: string) => CAMPAIGN.findIndex(m => m.id === id) + 1;
  const LEVEL = {
    apprentissage: 'Apprentissage',
    facile: 'Facile',
    moyen: 'Moyen',
    difficile: 'Difficile',
    extreme: 'Extrême',
  } as const;
  function play(scenario: string) {
    ui.scenario = scenario;
    onstart();
  }

  let helpOpen = $state(false);
  let helpButton = $state<HTMLButtonElement>();
  function closeHelp() {
    helpOpen = false;
    queueMicrotask(() => helpButton?.focus());
  }
</script>

{#if ui.screen === 'menu'}
  <div class="panel" role="dialog" aria-modal="true" aria-labelledby="menu-title" inert={helpOpen}>
    <h1 id="menu-title">{ui.game === 'trizzycle' ? 'Trizzycle' : 'Boucle !'}</h1>
    {#if !campaign}
      <!-- deux jeux sur le même site : Boucle !, et sa version parallèle aux bacs de tri -->
      <div class="games" role="group" aria-label="Choisir le jeu">
        <button type="button" class="game" aria-pressed={ui.game === 'boucle'} onclick={() => (ui.game = 'boucle')}
          >Boucle !</button
        >
        <button
          type="button"
          class="game"
          aria-pressed={ui.game === 'trizzycle'}
          onclick={() => (ui.game = 'trizzycle')}>Trizzycle</button
        >
      </div>
    {/if}
    {#if campaign}
      <h2>Campagne</h2>
      <div class="missions" role="group" aria-label="Choisir une mission">
        {#each CAMPAIGN as m, i (m.id)}
          <button type="button" class="mission" aria-pressed={mission.id === m.id} onclick={() => (chosen = m.id)}>
            {#if ui.completed.includes(m.id)}<span class="done" aria-label="réussie">✓</span>{/if}
            <svg viewBox="0 0 {MAP_W} {MAP_H}" aria-hidden="true">
              <rect width={MAP_W} height={MAP_H} fill="#cfe8b8" />
              {#each MAPS[m.map].water as r}<rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  rx="30"
                  fill="#6cc4ee"
                />{/each}
            </svg>
            <small>Mission {i + 1}</small>
            {m.name}
            {#if m.level}<span class="level {m.level}">{LEVEL[m.level]}</span>{/if}
          </button>
        {/each}
      </div>
      <!-- le message de la mission choisie -->
      <div class="brief" aria-live="polite">
        <p>
          <b>Mission {number(mission.id)} : {mission.name}</b>{ui.completed.includes(mission.id)
            ? ' · réussie ✓'
            : ''}<br />{mission.hint}
          {#if mission.stages.length}<br /><small
              >Pour commencer : {mission.stages[0].objectives.map(objectiveText).join(' · ')}</small
            >{/if}
        </p>
        <button type="button" class="primary" use:focus onclick={() => play(mission.id)}
          >Jouer la mission {number(mission.id)}</button
        >
      </div>
      <button type="button" onclick={() => (campaign = false)}>Retour</button>
    {:else}
      <div class="maps" role="group" aria-label="Choisir une carte">
        {#each MAP_IDS as id (id)}
          <button type="button" class="map" aria-pressed={ui.map === id} onclick={() => (ui.map = id)}>
            <svg viewBox="0 0 {MAP_W} {MAP_H}" aria-hidden="true">
              <rect width={MAP_W} height={MAP_H} fill="#cfe8b8" />
              {#each MAPS[id].water as r}<rect x={r.x} y={r.y} width={r.w} height={r.h} rx="30" fill="#6cc4ee" />{/each}
            </svg>
            {MAPS[id].name}
          </button>
        {/each}
      </div>
      <p>{MAPS[ui.map].hint}</p>
      <label class="discovery">
        <input type="checkbox" bind:checked={ui.discovery} />
        Mode découverte : argent infini (Réseau infini)
      </label>
      {#if ui.game === 'trizzycle'}
        <p class="pitch">
          Les quartiers remplissent leurs bacs : le jaune passe par le centre de tri, le verre file au recycleur, les
          ordures brûlent ou s’enfouissent ; puis viennent les biodéchets et les encombrants.
        </p>
        <button type="button" class="primary" use:focus onclick={() => play('trizzycle')}>Réseau infini</button>
      {:else}
        <button type="button" class="primary" use:focus onclick={() => play('infini')}>Réseau infini</button>
        <button type="button" onclick={() => (campaign = true)}>Campagne</button>
      {/if}
      <button type="button" bind:this={helpButton} onclick={() => (helpOpen = true)}>Aide</button>
    {/if}
  </div>
  {#if helpOpen}<Help onclose={closeHelp} />{/if}
{/if}

<style>
  .panel {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: safe center; /* écran trop court : on fait défiler sans couper le haut */
    overflow-y: auto;
    padding: 16px 0;
    gap: 14px;
    background: #f4f1ea;
    color: #2b2f36;
    font-family: system-ui, sans-serif;
    pointer-events: auto;
  }
  h1 {
    margin: 0 0 16px;
    font-size: 56px;
  }
  button {
    min-width: 240px;
    min-height: 56px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #f4f1ea;
    color: #2b2f36;
    font:
      700 20px system-ui,
      sans-serif;
    cursor: pointer;
  }
  .primary {
    background: #2b2f36;
    color: #f4f1ea;
  }
  h2 {
    margin: 0;
  }
  .games {
    display: flex;
    gap: 8px;
    margin-top: -12px;
  }
  .game {
    min-width: 140px;
    min-height: 44px;
    font-size: 17px;
  }
  .game[aria-pressed='true'] {
    background: #2b2f36;
    color: #f4f1ea;
  }
  .discovery {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-weight: 600;
    cursor: pointer;
  }
  .discovery input {
    width: 22px;
    height: 22px;
    accent-color: #2b2f36;
  }
  .pitch {
    max-width: 560px;
    font-size: 15px;
    opacity: 0.85;
  }
  .maps {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .map {
    min-width: 0;
    width: 180px;
    padding: 8px;
    font-size: 16px;
  }
  .map svg {
    display: block;
    width: 100%;
    border-radius: 6px;
    margin-bottom: 4px;
  }
  .map[aria-pressed='true'] {
    background: #2b2f36;
    color: #f4f1ea;
  }
  p {
    margin: 0 16px;
    min-height: 1.5em;
    text-align: center;
  }
  /* campagne : une carte par mission, la réussie marquée d'un ✓ vert */
  .missions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
    width: min(760px, calc(100% - 32px));
  }
  .mission {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
    padding: 8px;
    font-size: 16px;
  }
  .mission svg {
    display: block;
    width: 100%;
    border-radius: 6px;
    margin-bottom: 4px;
  }
  .mission small {
    font-size: 12px;
    font-weight: 600;
    opacity: 0.75;
  }
  .level {
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    color: #fff;
    font-size: 11px;
    letter-spacing: 0.03em;
  }
  .apprentissage {
    background: #1d6fd6;
  }
  .facile {
    background: #2f9e44;
  }
  .moyen {
    background: #e08a1e;
  }
  .difficile {
    background: #d62828;
  }
  .extreme {
    background: #2b2f36;
    box-shadow: 0 0 0 1.5px #d62828;
  }
  .mission[aria-pressed='true'] {
    background: #2b2f36;
    color: #f4f1ea;
  }
  .done {
    position: absolute;
    top: -8px;
    right: -8px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 2px solid #fff;
    border-radius: 50%;
    background: #2f9e44;
    color: #fff;
    font-size: 16px;
  }
  .brief {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    max-width: 640px;
    min-height: 150px;
  }
  .brief small {
    font-size: 14px;
    opacity: 0.8;
  }
</style>
