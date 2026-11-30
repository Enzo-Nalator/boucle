<script lang="ts">
  import { MAP_H, MAP_IDS, MAP_W, MAPS } from '../sim/maps';
  import Help from './Help.svelte';
  import { ui, type Mode } from './store.svelte';
  let { onstart }: { onstart: () => void } = $props();
  const focus = (el: HTMLElement) => el.focus();

  let campaign = $state(false);
  function play(mode: Mode) {
    ui.mode = mode;
    onstart();
  }
  function openHelp() {
    ui.mode = campaign ? 'mission1' : 'survie'; // l'aide suit le mode affiché
    helpOpen = true;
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
    <h1 id="menu-title">Boucle !</h1>
    {#if campaign}
      <h2>Campagne</h2>
      <p><b>Mission 1 : La boucle à redresser</b></p>
      <p>
        Sur une grille, une boucle déjà construite perd de l’argent : complète-la et agrandis-la. Mission en cours de
        conception, sans condition de victoire pour l’instant.
      </p>
      <button type="button" class="primary" use:focus onclick={() => play('mission1')}>Jouer la mission 1</button>
      <button type="button" bind:this={helpButton} onclick={openHelp}>Aide de la mission</button>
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
      <button type="button" class="primary" use:focus onclick={() => play('survie')}>Réseau infini</button>
      <button type="button" onclick={() => (campaign = true)}>Campagne</button>
      <button type="button" bind:this={helpButton} onclick={openHelp}>Aide</button>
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
    justify-content: center;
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
</style>
