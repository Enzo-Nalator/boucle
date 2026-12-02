<script lang="ts">
  import { ui } from './store.svelte';
  const focus = (el: HTMLElement) => el.focus();
</script>

<!-- fenêtre d'explication de la campagne : le temps est en pause tant qu'elle est ouverte -->
{#if ui.screen === 'play' && ui.popup && !ui.paused}
  <div class="backdrop">
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="note-title" aria-describedby="note-text">
      <h2 id="note-title">{ui.popup.title}</h2>
      <p id="note-text">{ui.popup.text}</p>
      <button type="button" use:focus onclick={() => (ui.popup = null)}>Compris</button>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: rgba(43, 47, 54, 0.25);
    pointer-events: auto;
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-width: 460px;
    padding: 20px 24px;
    border: 2px solid #2b2f36;
    border-radius: 16px;
    background: #f4f1ea;
    color: #2b2f36;
    font-family: system-ui, sans-serif;
    box-shadow: 0 8px 0 rgba(43, 47, 54, 0.15);
  }
  h2 {
    margin: 0;
    font-size: 24px;
  }
  p {
    margin: 0;
    font-size: 17px;
    line-height: 1.45;
  }
  button {
    align-self: flex-end;
    min-width: 140px;
    min-height: 48px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #2b2f36;
    color: #f4f1ea;
    font:
      700 18px system-ui,
      sans-serif;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid #1d6fd6;
    outline-offset: 2px;
  }
</style>
