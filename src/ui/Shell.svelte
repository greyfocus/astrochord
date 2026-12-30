<!--
  Places the page's regions. Compact: one column, top to bottom, with the play bar held at the
  bottom. Wide: the top bar over three panes that scroll on their own.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Snippet } from 'svelte';

  import { keepFocus } from './layout-focus.svelte.js';
  import type { Reveal } from './reveal.svelte.js';

  interface Props {
    wide: boolean;
    reveal: Reveal;
    /** Whether a sheet covers the lower part of the page, which must still scroll above it. */
    covered: boolean;
    /** Whether a part's panel is open, behind which only the part's lane stays in use. */
    paneled: boolean;
    /** Whether the window is too short for the usual sheet. */
    short: boolean;
    top: Snippet;
    stage: Snippet;
    chords: Snippet;
    /** What scrolls under the stage on wide screens; compact has no room for it. */
    views: Snippet;
    detail: Snippet;
    bottom: Snippet;
  }

  const {
    wide,
    reveal,
    covered,
    paneled,
    short,
    top,
    stage,
    chords,
    views,
    detail,
    bottom,
  }: Props = $props();

  let barHeight = $state(0);
  let stageHeight = $state(0);
  /** The stage's height when nothing covers the page: its place is held while something does. */
  let restHeight = $state(0);
  /** How far down the screen the pinned stage reaches. */
  let stageBottom = $state(0);
  let stagePane = $state<HTMLElement>();

  function measure(): void {
    if (stagePane) stageBottom = Math.ceil(stagePane.getBoundingClientRect().bottom);
  }

  function resized(height: number): void {
    stageHeight = height;

    if (!covered) restHeight = height;

    measure();
  }

  $effect(() => {
    if (covered) void tick().then(measure);
  });

  keepFocus(
    () => wide,
    () => reveal,
  );
</script>

<svelte:window onscroll={measure} onresize={measure} />

<main
  data-layout={wide ? 'wide' : 'compact'}
  class:covered
  class:short={covered && short}
  style:--stage-bottom={covered ? `${String(stageBottom)}px` : undefined}
  style:--play-bar={wide ? undefined : `${String(barHeight)}px`}
  style:--pinned={covered ? `${String(stageHeight)}px` : undefined}
>
  <div class="top" inert={paneled}>{@render top()}</div>
  <div class="pane" data-pane="middle" bind:this={stagePane} bind:offsetHeight={null, resized}>
    {@render stage()}
  </div>
  {#if covered}
    <!-- Holds the stage's place, so that neither the page's height nor its scroll changes. -->
    <div class="held" style:height="{Math.max(restHeight - (short ? 0 : stageHeight), 0)}px"></div>
  {/if}
  <div class="pane" data-pane="left" inert={paneled}>{@render chords()}</div>
  {#if wide}
    <div class="pane" data-pane="views">{@render views()}</div>
  {/if}
  <div class="pane" data-pane="right">{@render detail()}</div>
  {#if covered}
    <!-- Room to scroll what is at the end of the page out from under the sheet. -->
    <div class="room"></div>
  {/if}
  {#if !wide}
    <div class="bottom" bind:offsetHeight={barHeight}>{@render bottom()}</div>
  {/if}
</main>

<style>
  main {
    box-sizing: border-box;
    min-height: 100dvh;
    max-width: var(--page-max);
    margin: 0 auto;
    --lane: var(--surface);
    --page-padding: clamp(0.75rem, 3vw, 2rem);
    --page-left: max(var(--page-padding), env(safe-area-inset-left, 0px));
    --page-right: max(var(--page-padding), env(safe-area-inset-right, 0px));
    padding: max(var(--page-padding), env(safe-area-inset-top, 0px)) var(--page-right) 0
      var(--page-left);
    display: flex;
    flex-direction: column;
    --region-gap: 1.25rem;
    gap: var(--region-gap);
    /* Where the sheet's top rests at half height. */
    --half-top: max(calc(100dvh - var(--sheet-half)), var(--stage-bottom, 0px));
  }

  /* A phone on its side: more room under a lane that is at the top. */
  @media (max-height: 30rem) {
    main[data-layout='compact'] {
      --lane-height: 2.5rem;
    }

    main[data-layout='compact'] .bottom {
      padding-block: var(--space-xs) max(var(--space-xs), env(safe-area-inset-bottom, 0px));
    }
  }

  .held {
    flex-shrink: 0;
    /* It stands beside the stage, not after it. */
    margin-top: calc(-1 * var(--region-gap));
  }

  .room {
    flex-shrink: 0;
    height: calc(var(--sheet-half) - var(--play-bar, 0px));
  }

  .pane {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    min-width: 0;
  }

  .pane[data-pane='right'] {
    display: contents;
  }

  /* Behind a sheet only the stage shows, pinned at the top; the chord buttons stay below it. */
  .covered [data-pane='middle'] {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: env(safe-area-inset-top, 0px) 0 var(--space-s);
    background: var(--ink);
  }

  /*
   * A short window: the sheet gets all there is under the stage, which is pinned over the top bar
   * with no more than the tiles and a lane.
   */
  main.short {
    --half-top: var(--stage-bottom, 0px);
    --lane-height: 1.75rem;
    --stage-gap: var(--space-xs);
  }

  .short [data-pane='middle'] {
    position: fixed;
    right: 0;
    left: 0;
    padding: max(var(--space-xs), env(safe-area-inset-top, 0px)) var(--page-right) var(--space-xs)
      var(--page-left);
  }

  .short .held {
    margin-top: 0;
  }

  .short .bottom {
    padding-block: var(--space-xs) max(var(--space-xs), env(safe-area-inset-bottom, 0px));
  }

  /* What takes focus here scrolls out from under the pinned stage and the sheet. */
  .covered [data-pane='left'] :global(*) {
    scroll-margin-top: var(--pinned);
    scroll-margin-bottom: var(--sheet-half);
  }

  .bottom {
    position: sticky;
    bottom: 0;
    /* Over the sheet, which rises and is dragged down behind it. */
    z-index: 3;
    /* From edge to edge, so nothing of the page shows beside it under the sheet. */
    margin: auto calc(-1 * var(--page-right)) 0 calc(-1 * var(--page-left));
    padding: var(--space-s) var(--page-right)
      calc(var(--space-s) + env(safe-area-inset-bottom, 0px)) var(--page-left);
    border-top: var(--control-border);
    background: var(--ink);
  }

  main[data-layout='wide'] {
    display: grid;
    /* A stage too tall for a short window scrolls, leaving what is under it some room. */
    grid-template:
      'top top top' auto
      'left middle right' minmax(0, auto)
      'left views right' minmax(var(--views-height, 8rem), 1fr)
      / var(--left-pane) minmax(0, 1fr) var(--right-pane);
    height: 100dvh;
    --page-padding: var(--space-m);
    --backdrop: var(--panel);
    --lane: var(--ink);
    --panel-border: 1px solid color-mix(in srgb, var(--border) 60%, transparent);
    padding-top: max(var(--space-m), env(safe-area-inset-top, 0px));
    padding-bottom: max(var(--space-m), env(safe-area-inset-bottom, 0px));
    gap: var(--space-m);
  }

  /* A short wide window: lower lanes and closer rows, so that all show without scrolling the stage. */
  @media (max-height: 53rem) {
    main[data-layout='wide'] {
      /* All that is left to the four of them, down to 600 pixels. */
      --lane-height: clamp(1.25rem, 1.25rem + (100vh - 37.5rem) / 4, 3.5rem);
      --lane-head-height: 1.5rem;
      --tool-box-top: 2px;
      --tool-box-height: 1.25rem;
      --stage-gap: calc(var(--space-xs) / 2);
      --views-height: 6.5rem;
    }
  }

  /* Scrolled to from the + button, the chord buttons stop above the play bar. */
  [data-layout='compact'] :global(#chord-buttons) {
    scroll-margin-bottom: var(--play-bar);
  }

  /* Each area is a panel of its own, with the same space inside. */
  [data-layout='wide'] .top,
  [data-layout='wide'] .pane {
    padding: var(--space-m);
    border: var(--panel-border);
    border-radius: var(--radius);
    background: var(--panel);
  }

  [data-layout='wide'] .top {
    grid-area: top;
  }

  [data-layout='wide'] .pane {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: none;
  }

  [data-layout='wide'] [data-pane='left'] {
    grid-area: left;
  }

  [data-layout='wide'] [data-pane='middle'] {
    grid-area: middle;
  }

  [data-layout='wide'] [data-pane='views'] {
    grid-area: views;
  }

  /* With no chord there is nothing to show under the stage. */
  [data-layout='wide'] [data-pane='views']:not(:has(> *)) {
    visibility: hidden;
  }

  [data-layout='wide'] [data-pane='right'] {
    display: flex;
    grid-area: right;
  }

  /* A pane scrolls rather than squeezing what is in it. */
  .pane > :global(*) {
    flex-shrink: 0;
  }
</style>
