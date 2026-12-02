<script lang="ts">
  import { ui } from './store.svelte';

  /** Ce qu'on peut afficher ou cacher : sur tablette, pas de survol pour lire les infobulles. */
  const ITEMS = [
    { key: 'names', label: 'Outils', hint: 'noms sous les boutons' },
    { key: 'details', label: 'Légende', hint: 'matières, saleté, réparables' },
    { key: 'buildings', label: 'Bâtiments', hint: 'noms et stocks sur le plateau' },
  ] as const;
  let open = $state(true);
  const keys = ITEMS.map(it => it.key);
  /** « Tout » : allumé si tout l'est, à moitié si une partie l'est ; un appui allume tout, ou éteint tout. */
  const all = $derived(keys.every(k => ui.show[k]) ? 'true' : keys.some(k => ui.show[k]) ? 'mixed' : 'false');
  const toggleAll = () => {
    const on = all !== 'true';
    for (const k of keys) ui.show[k] = on;
  };
</script>

{#if ui.screen === 'play'}
  <section class="panel" aria-labelledby="view-title" data-no-build>
    <button type="button" class="head" aria-expanded={open} onclick={() => (open = !open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7S18.5 19 12 19 1.5 12 1.5 12z" fill="none" stroke-width="2" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
      <span id="view-title">Affichage</span>
      <span class="chev" aria-hidden="true">{open ? '▴' : '▾'}</span>
    </button>
    {#if open}
      <button type="button" class="row all" role="switch" aria-checked={all} onclick={toggleAll}>
        <span class="text"><b>Tout</b><small>afficher ou cacher d’un coup</small></span>
        <span class="track" aria-hidden="true"><span class="knob"></span></span>
      </button>
      {#each ITEMS as it (it.key)}
        <button
          type="button"
          class="row"
          role="switch"
          aria-checked={ui.show[it.key]}
          onclick={() => (ui.show[it.key] = !ui.show[it.key])}
        >
          <span class="text"><b>{it.label}</b><small>{it.hint}</small></span>
          <span class="track" aria-hidden="true"><span class="knob"></span></span>
        </button>
      {/each}
    {/if}
  </section>
{/if}

<style>
  .panel {
    position: absolute;
    top: 110px;
    left: 12px;
    width: 200px;
    padding: 4px;
    border: 2px solid #2b2f36;
    border-radius: 14px;
    background: #f4f1ea;
    color: #2b2f36;
    font-family: system-ui, sans-serif;
    pointer-events: auto;
  }
  button {
    display: flex;
    align-items: center;
    width: 100%;
    gap: 8px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid #1d6fd6;
    outline-offset: 1px;
  }
  .head {
    min-height: 40px;
    padding: 0 8px;
    font-size: 15px;
    font-weight: 700;
  }
  .head svg {
    width: 20px;
    height: 20px;
    fill: currentColor;
    stroke: currentColor;
  }
  .chev {
    margin-left: auto;
  }
  .row {
    min-height: 48px;
    padding: 4px 8px;
    border-top: 1px solid rgba(43, 47, 54, 0.15);
    border-radius: 0;
  }
  .text {
    display: flex;
    flex-direction: column;
    flex: 1;
    line-height: 1.2;
  }
  .text b {
    font-size: 14px;
  }
  .text small {
    font-size: 11px;
    color: #5b6068;
  }
  /* interrupteur : rail gris, ou vert avec la pastille à droite */
  .track {
    position: relative;
    flex: none;
    width: 38px;
    height: 22px;
    border-radius: 11px;
    background: #b8bcc4;
    transition: background 0.15s;
  }
  .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s;
  }
  [aria-checked='true'] .track {
    background: #2f9e44;
  }
  [aria-checked='true'] .knob {
    transform: translateX(16px);
  }
  /* une partie seulement : pastille au milieu */
  [aria-checked='mixed'] .track {
    background: #8cc79a;
  }
  [aria-checked='mixed'] .knob {
    transform: translateX(8px);
  }
  .all {
    border-bottom: 2px solid rgba(43, 47, 54, 0.3);
  }
  @media (prefers-reduced-motion: reduce) {
    .track,
    .knob {
      transition: none;
    }
  }
</style>
