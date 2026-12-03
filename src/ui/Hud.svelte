<script lang="ts">
  import Glyph from './book/Glyph.svelte';
  import { RES_CSS, RES_NAME } from './buildings';
  import { countdown, mmss, pct } from './format';
  import { ui } from './store.svelte';
  import { tooltip } from './tipAction';
  import type { Res } from '../sim/types';

  let detail = $state(false);
  const rate = $derived(!ui.hidden.includes('rate'));
  $effect(() => {
    if (ui.screen !== 'play') detail = false;
  });
  const signed = (v: number) => `${Math.round(v) < 0 ? '−' : '+'}${Math.abs(Math.round(v))} €`;
  const back = (n: number) => (n > 1 ? `${n} déchets recyclés ou réparés` : `${n} déchet recyclé ou réparé`);
  const indexInfo = $derived({
    title: 'Indice de circularité',
    text: `Sur la dernière minute, déchets produits par les quartiers : ${ui.circ.emit} ; recyclés ou réparés : ${ui.circ.back}. Le reste attend, roule ou est perdu. Les objets rendus aux quartiers comptent comme de nouveaux déchets.`,
  });
  const rows = $derived([
    [ui.bacs ? 'Recycleurs et composteurs' : 'Recycleurs (paquets recyclés)', ui.money.recycle],
    ['Fabricants (objets produits)', ui.money.fabricate],
    ['Réparateurs (objets réparés)', ui.money.repair],
    ['Entretien des bâtiments', ui.money.upkeep],
    [ui.bacs ? 'Décharge et incinérateur' : 'Décharge', ui.money.dump],
  ] as const);
  /** Trizzycle : ce qui manque à chaque bac pour partir. */
  const MISSING: Partial<Record<Res, string>> = {
    jaune: 'sans centre de tri',
    verre: 'sans recycleur de verre',
    gris: 'sans incinérateur ni décharge',
    bio: 'sans composteur',
    encombrant: 'sans déchetterie',
  };
  // total des lignes telles qu'affichées, pour que l'addition tombe juste (repris d'autman)
  const total = $derived(rows.reduce((s, [, v]) => s + Math.round(v), 0));

  /** Texte de la bulle et explication de chaque événement ; Trizzycle parle de bacs et de refus de tri. */
  const BOUCLE_EVENTS = {
    quartier: [
      'Nouveau quartier',
      'Un quartier apparaît. Relie-le vite : sans route, il déborde en moins d’une minute.',
    ],
    matiere: ['Nouveau déchet', 'Les quartiers vont produire cette matière : prévois son recycleur.'],
    contamination: [
      'Plus de saleté',
      'Les déchets sales et très sales deviennent plus fréquents : un centre de tri lave les sales, une décharge prend les autres.',
    ],
    emission: ['Plus de déchets', 'Les quartiers vont produire davantage : renforce ce qui sature.'],
    panne: ['Panne', 'Des bâtiments au hasard s’arrêtent un moment ; un atelier de maintenance raccourcit les pannes.'],
  } as const;
  const EVENTS = $derived(
    ui.bacs
      ? {
          ...BOUCLE_EVENTS,
          matiere: ['Nouveau bac', 'Les quartiers vont remplir ce bac : prévois sa filière.'],
          contamination: [
            'Plus d’erreurs de tri',
            'Le bac jaune contiendra plus de refus, que le tri envoie aux ordures : un centre de sensibilisation les réduit.',
          ],
        }
      : BOUCLE_EVENTS,
  );
  /** Une bulle par événement du prochain moment : une panne peut s'ajouter à un autre. */
  const events = $derived.by(() => {
    const next = ui.next;
    if (!next) return [];
    const kinds = next.outage && next.kind !== 'panne' ? [next.kind, 'panne' as const] : [next.kind];
    return kinds.map(kind => {
      const [title, text] = EVENTS[kind],
        res = kind === 'matiere' ? next.res : undefined;
      return { kind, res, in: next.in, label: res ? `${title} : ${RES_NAME[res].toLowerCase()}` : title, text };
    });
  });
  const goalInfo = {
    title: 'Objectifs de la mission',
    text: 'Atteins tous les objectifs de l’étape pour passer à la suivante ; la dernière étape gagne la mission. Un objectif atteint le reste, même si tu démolis ensuite. Les objectifs bonus sont facultatifs : ils ne retiennent rien.',
  };
</script>

{#if ui.screen === 'play'}
  <div class="toast" role="status">{ui.hint}</div>
  <!-- comme la barre d'outils : ces blocs arrêtent le clic, et l'on n'y cache pas de bâtiment -->
  <div class="top">
    <div class="hud" data-no-build>
      {#if !ui.hidden.includes('money')}<div class="money">
          <!-- argent par minute : caché tant que la mission ne l'a pas présenté -->
          <button
            type="button"
            class="budget"
            aria-expanded={rate ? detail : undefined}
            onclick={() => (detail = rate && !detail)}
          >
            <!-- mode découverte : argent infini ; le détail par minute reste, pour les essais -->
            <span class:low={ui.budget < 25}>{ui.budget === Infinity ? '∞' : Math.round(ui.budget)} €</span>
            {#if rate}<small class:low={total < 0}>{signed(total)} / min {detail ? '▴' : '▾'}</small>{/if}
          </button>
          {#if detail && rate}
            <dl class="detail" data-no-build>
              {#each rows as [label, v] (label)}
                <dt>{label}</dt>
                <dd class:low={v < -0.5}>{signed(v)}</dd>
              {/each}
              <dt class="total">Par minute (hors construction)</dt>
              <dd class="total" class:low={total < 0}>{signed(total)}</dd>
            </dl>
          {/if}
        </div>{/if}
      {#if !ui.hidden.includes('index')}<button
          type="button"
          class="index"
          aria-describedby="boucle-tip"
          use:tooltip={indexInfo}
        >
          <span>{pct(ui.index)}</span>
          <small>{back(ui.circ.back)} sur {ui.circ.emit} (1 min)</small>
        </button>{/if}
      <span>{mmss(ui.time)}</span>
      {#each events as event (event.kind)}
        <button
          type="button"
          class="next"
          class:soon={event.in <= 10}
          aria-label="{event.label} dans {countdown(event.in)}"
          aria-describedby="boucle-tip"
          use:tooltip={{ title: `${event.label} dans ${countdown(event.in)}`, text: event.text }}
        >
          {#if event.kind === 'quartier'}
            <Glyph kind="quartier" size={26} />
          {:else if event.res}
            <i style="background:{RES_CSS[event.res]}" aria-hidden="true"></i>
          {:else}
            <b aria-hidden="true">{event.kind === 'contamination' ? '●' : event.kind === 'emission' ? '▲' : '!'}</b>
          {/if}
          <span>{event.label}</span>
          {countdown(event.in)}
        </button>
      {/each}
      <button type="button" class="pause" aria-label="Pause" onclick={() => (ui.paused = true)}>❚❚</button>
    </div>
    {#if ui.show.details}
      <div class="legend" data-no-build>
        {#each ui.bins as b (b.res)}
          <span class="chip" class:missing={!b.covered}>
            <i style="background:{RES_CSS[b.res]}"></i>{RES_NAME[b.res]}{b.covered ? '' : ` : ${MISSING[b.res]}`}
          </span>
        {/each}
        <!-- Trizzycle : le verre a déjà sa pastille de bac -->
        {#each ui.materials.filter(m => !ui.bins.some(b => b.res === m.res)) as m (m.res)}
          <span class="chip" class:missing={!m.covered}>
            <i style="background:{RES_CSS[m.res]}"></i>{RES_NAME[m.res]}{m.covered ? '' : ' : sans recycleur'}
          </span>
        {/each}
        <span class="chip">■ déchet → ● matière → ▲ objet</span>
        <!-- taux des déchets neufs ; pas de saleté (début du tutoriel) : rien à signaler -->
        {#if ui.bacs}<span class="chip">refus de tri : {pct(ui.contamination)}</span>
        {:else if ui.contamination > 0}<span class="chip">● sale : {pct(ui.contamination)}</span>{/if}
        {#if ui.veryDirty > 0 && !ui.bacs}
          <span class="chip" class:missing={!ui.dumped}>
            ✖ très sale : {pct(ui.veryDirty)}{ui.dumped ? '' : ' : sans décharge'}
          </span>
        {/if}
        {#if ui.repairable > 0}<span class="chip">✚ réparable : {pct(ui.repairable)}</span>{/if}
        {#if ui.urbanisme}<span class="chip" class:missing={ui.annoyed > 0}
            >{ui.annoyed ? `Quartiers gênés : ${ui.annoyed}` : 'Aucun quartier gêné'}</span
          >{/if}
      </div>
    {/if}
  </div>
  {#if ui.objectives.length}
    <!-- objectifs de la mission, sur le côté droit -->
    <aside class="goals" aria-label="Objectifs de la mission" data-no-build use:tooltip={goalInfo}>
      <h2>Objectifs{ui.stage.count > 1 ? ` · étape ${ui.stage.index + 1}/${ui.stage.count}` : ''}</h2>
      {#each ui.objectives as o (o.text)}
        <div
          class="goal"
          class:done={o.done}
          class:bonus={o.bonus}
          role="progressbar"
          aria-label={o.text}
          aria-valuenow={Math.floor(o.value)}
          aria-valuemax={o.target}
        >
          <span
            >{#if o.bonus}<b class="tag">Bonus</b>{/if}{o.done ? '✓ ' : ''}{o.text}</span
          >
          <span class="bar"><i style="width:{(100 * o.value) / o.target}%"></i></span>
          <small
            >{o.unit === 's'
              ? `${mmss(o.value)} / ${mmss(o.target)}`
              : `${Math.floor(o.value)} / ${o.target}${o.unit ? ` ${o.unit}` : ''}`}</small
          >
        </div>
      {/each}
    </aside>
  {/if}
  {#if ui.news}<div class="news" role="status">{ui.news}</div>{/if}
{/if}

<style>
  button {
    pointer-events: auto;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #f4f1ea;
    color: #2b2f36;
    font: inherit;
    cursor: pointer;
  }
  .budget {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 2px 12px;
  }
  .budget small {
    font-size: 15px;
    color: #17692c;
  }
  .budget small.low {
    color: #d62828;
  }
  .pause {
    min-width: 44px;
    min-height: 44px;
    font-size: 16px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    padding: 0 8px;
    font:
      700 13px system-ui,
      sans-serif;
    color: #2b2f36;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    background: #fff;
  }
  .chip i {
    width: 11px;
    height: 11px;
  }
  .missing {
    outline: 2px solid #d62828;
    color: #b01e1e;
  }
  .news {
    position: absolute;
    bottom: 132px;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: calc(100% - 32px);
    box-sizing: border-box;
    padding: 10px 16px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #ffe9a8;
    color: #2b2f36;
    font:
      700 16px system-ui,
      sans-serif;
  }
  .money {
    position: relative;
  }
  .index {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    padding: 0;
    border: 0;
    background: none;
    line-height: 1.1;
    cursor: help;
  }
  .index small {
    font-size: 14px;
    font-weight: 600;
  }
  .detail {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: 2;
    white-space: nowrap;
    display: grid;
    grid-template-columns: auto auto;
    gap: 6px 20px;
    margin: 0;
    padding: 12px 16px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #fff;
    color: #2b2f36;
    font:
      14px system-ui,
      sans-serif;
    font-variant-numeric: tabular-nums;
  }
  dd {
    margin: 0;
    text-align: right;
    font-weight: 700;
    color: #17692c;
  }
  dd.low {
    color: #d62828;
  }
  .total {
    border-top: 1.5px solid #2b2f36;
    padding-top: 6px;
    font-weight: 700;
  }
  .toast {
    position: absolute;
    top: 102px;
    z-index: 1;
    left: 50%;
    transform: translateX(-50%);
    padding: 8px 16px;
    border-radius: 20px;
    background: #2b2f36;
    color: #fff;
    font:
      700 16px system-ui,
      sans-serif;
    white-space: nowrap;
  }
  .toast:empty {
    padding: 0;
  }
  .top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    flex-direction: column;
    align-items: center; /* blocs à la largeur de leur contenu : la carte reste libre de part et d'autre */
  }
  .hud,
  .legend,
  .detail {
    pointer-events: auto;
  }
  .hud {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px 14px;
    padding: 12px 8px 8px;
    font:
      700 28px system-ui,
      sans-serif;
    color: #2b2f36;
    font-variant-numeric: tabular-nums;
  }
  .low {
    color: #d62828;
  }
  .next {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 32px;
    padding: 2px 12px;
    border: 2px solid #2b2f36;
    border-radius: 999px;
    font-size: 20px;
    background: #f4f1ea;
  }
  .next i {
    width: 16px;
    height: 16px;
  }
  .next > span {
    font-size: 15px;
  }
  .soon {
    border-color: #d62828;
    color: #d62828;
    animation: blink 0.8s ease-in-out infinite alternate;
  }
  .soon :global(svg) {
    fill: #d62828 !important;
    stroke: #d62828 !important;
  }
  @keyframes blink {
    from {
      opacity: 1;
    }
    to {
      opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .soon {
      animation: none;
    }
  }
  /* objectifs de mission : panneau sur le côté droit, sous le HUD */
  .goals {
    pointer-events: auto;
    position: absolute;
    top: 110px;
    right: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 190px;
    padding: 10px 12px;
    border: 2px solid #2b2f36;
    border-radius: 12px;
    background: #f4f1ea;
    color: #2b2f36;
    font:
      600 14px system-ui,
      sans-serif;
  }
  .goals h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
  }
  .goal {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .goal small {
    font-size: 13px;
    text-align: right;
  }
  .goal .bar {
    height: 8px;
    border-radius: 4px;
    background: #e3e3e3;
    overflow: hidden;
  }
  .goal .bar i {
    display: block;
    height: 100%;
    background: #2f9e44;
  }
  .goal.done {
    color: #17692c;
  }
  /* bonus : facultatif, en doré, séparé des objectifs à remplir */
  .goal.bonus {
    padding-top: 8px;
    border-top: 1.5px dashed #c9a227;
  }
  .goal.bonus .bar i {
    background: #d4a514;
  }
  .tag {
    margin-right: 6px;
    padding: 1px 5px;
    border-radius: 4px;
    background: #d4a514;
    color: #fff;
    font-size: 11px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
</style>
