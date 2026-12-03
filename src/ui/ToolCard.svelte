<script lang="ts">
  import { toolInfo } from './help';
  import { toolIcon } from './icons';
  import { ui } from './store.svelte';

  /** Fiche de l'outil en main (sur tablette, pas de survol) ; rien pour la route, l'outil par défaut. */
  const info = $derived(
    ui.tool === 'route' ? null : toolInfo(ui.tool, !ui.hidden.includes('money'), ui.urbanisme, ui.bacs),
  );
</script>

{#if ui.screen === 'play' && info}
  <aside class="card" aria-label="Outil choisi" aria-live="polite" data-no-build>
    <h2>
      <svg viewBox="0 0 24 24" aria-hidden="true">{@html toolIcon(ui.tool)}</svg>
      {info.title}
    </h2>
    <p>{info.text}</p>
    <button type="button" onclick={() => (ui.tool = 'route')}>Annuler</button>
  </aside>
{/if}

<style>
  .card {
    position: absolute;
    right: 12px;
    bottom: calc(100% + 4px); /* au-dessus de la barre d'outils, qui la contient, à droite : loin de ce qu'on pose */
    width: 270px;
    max-height: 45vh;
    overflow: auto;
    padding: 10px 12px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #f4f1ea;
    color: #2b2f36;
    font:
      14px/1.35 system-ui,
      sans-serif;
    pointer-events: auto;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    font-size: 15px;
  }
  svg {
    width: 22px;
    height: 22px;
    flex: none;
    fill: currentColor;
    stroke: currentColor;
  }
  p {
    margin: 0 0 8px;
  }
  button {
    min-height: 40px;
    padding: 0 14px;
    border: 2px solid #2b2f36;
    border-radius: 10px;
    background: #fff;
    color: #2b2f36;
    font:
      700 14px system-ui,
      sans-serif;
    cursor: pointer;
  }
</style>
