<!--
  Places the page's regions. Compact: one column, top to bottom, with the play bar held at the
  bottom. Wide: the top bar over three panes that scroll on their own.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';

  import type { Reveal } from './reveal.svelte.js';

  interface Props {
    wide: boolean;
    reveal: Reveal;
    /** Whether a sheet covers the lower part of the page, which must still scroll above it. */
    covered: boolean;
    top: Snippet;
    stage: Snippet;
    chords: Snippet;
    /** What shows under the stage, after the chord buttons on compact. */
    views: Snippet;
    detail: Snippet;
    bottom: Snippet;
  }

  const { wide, reveal, covered, top, stage, chords, views, detail, bottom }: Props = $props();

  let barHeight = $state(0);
  let stageHeight = $state(0);

  // A change of layout builds some controls anew: focus on one of them moves to its counterpart.
  let builtWide = untrack(() => wide);

  $effect.pre(() => {
    if (wide === builtWide) return;

    builtWide = wide;

    const focused = document.activeElement;

    // The detail looks after focus inside it.
    if (!(focused instanceof HTMLElement) || focused === document.body) return;

    if (focused.closest('[data-pane="right"]') !== null) return;

    void tick().then(() => {
      if (!focused.isConnected) reveal.refocus(focused);
    });
  });
</script>

<main
  data-layout={wide ? 'wide' : 'compact'}
  class:covered
  style:--play-bar={wide ? undefined : `${String(barHeight)}px`}
  style:--pinned={covered ? `${String(stageHeight)}px` : undefined}
>
  <div class="top">{@render top()}</div>
  <div class="pane" data-pane="middle" bind:offsetHeight={stageHeight}>{@render stage()}</div>
  <div class="pane" data-pane="left">{@render chords()}</div>
  <div class="pane" data-pane="views">{@render views()}</div>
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
    --page-padding: clamp(0.75rem, 3vw, 2rem);
    --page-left: max(var(--page-padding), env(safe-area-inset-left, 0px));
    --page-right: max(var(--page-padding), env(safe-area-inset-right, 0px));
    padding: max(var(--page-padding), env(safe-area-inset-top, 0px)) var(--page-right) 0
      var(--page-left);
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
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

  .covered [data-pane='views'] {
    display: none;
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
    grid-template:
      'top top top' auto
      'left middle right' auto
      'left views right' minmax(0, 1fr)
      / var(--left-pane) minmax(0, 1fr) var(--right-pane);
    height: 100dvh;
    padding-top: max(1rem, env(safe-area-inset-top, 0px));
    padding-bottom: max(1rem, env(safe-area-inset-bottom, 0px));
    gap: 1rem;
  }

  /* Scrolled to from the + tile, the chord buttons stop above the play bar. */
  [data-layout='compact'] :global(#chord-buttons) {
    scroll-margin-bottom: var(--play-bar);
  }

  [data-layout='wide'] .top {
    grid-area: top;
  }

  [data-layout='wide'] .pane {
    min-height: 0;
    overflow-y: auto;
    /* Room for focus and selection outlines, which the scrolling would cut off. */
    padding: var(--space-xs);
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

  [data-layout='wide'] [data-pane='right'] {
    display: flex;
    grid-area: right;
  }

  /* A pane scrolls rather than squeezing what is in it. */
  .pane > :global(*) {
    flex-shrink: 0;
  }
</style>
