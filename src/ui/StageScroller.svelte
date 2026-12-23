<!--
  The row's sideways scroller, with a fade at each edge the row goes past. It brings into view
  what has just changed: a chord added, the open card's chord, the playing one. So too a tile
  reached with Tab.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Snippet } from 'svelte';

  import type { Progression } from '$state/progression';

  import { rowChange } from './row-change.js';
  import { bringIntoView, bringTileIntoView, edgesOf } from './row-view.js';
  import type { RowEdges } from './row-view.js';

  interface Props {
    progression: Progression;
    /** What the tiles read, which sets their widths. */
    tileText: string;
    /** The index of the chord whose card is open, or null. */
    selected: number | null;
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The grid, which gets `--view-width`: how wide what shows of the row is. */
    children: Snippet;
  }

  const { progression, tileText, selected, current, children }: Props = $props();

  let scroller = $state<HTMLElement>();
  let viewWidth = $state(0);
  /** Without a scroll bar under the row, which is not to be faded. */
  let viewHeight = $state(0);
  let contentWidth = $state(0);
  let edges = $state.raw<RowEdges>({ before: false, after: false });
  let chordsBefore = untrack(() => progression);

  function readEdges(): void {
    if (scroller) edges = edgesOf(scroller);
  }

  /**
   * A tile reached with Tab: the browser's own scrolling leaves one that shows in part under a
   * fade. On the key, not on focus, which is also handed back to a tile by code and must not
   * take a row the user scrolled away back to it.
   */
  function tabbed({ key, target }: KeyboardEvent): void {
    if (key !== 'Tab' || !scroller || !(target instanceof HTMLElement)) return;

    if (target.matches('.tile')) bringTileIntoView(scroller, target);
  }

  // Widths and names change what is past the edges, with no scroll event.
  $effect(() => {
    // Read so that each change runs this again, whatever its value: an emptied row too.
    const changes = [viewWidth, contentWidth, tileText];

    if (changes.length > 0) readEdges();
  });

  // One effect each, so only what changed is brought in: a chord added at the end,
  // the open card's chord (moved or added from it), the playing one.
  $effect(() => {
    const now = progression;

    // Not only the progression: a new scale renames the chords, which moves their tiles.
    const empty = tileText === '';
    const change = rowChange(chordsBefore, now);

    chordsBefore = now;

    if (change === 'appended') bringIntoView(scroller, now.length - 1);
    else if (change === 'replaced') scroller?.scrollTo({ left: 0 });
    else if (!empty)
      untrack(() => {
        bringIntoView(scroller, selected ?? current);
      });
  });
  $effect(() => {
    bringIntoView(scroller, selected);
  });
  $effect(() => {
    bringIntoView(scroller, current);
  });
</script>

<div class="frame">
  <!-- Only hears the keys of what is in it; it takes no action of its own. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="scroll"
    bind:this={scroller}
    bind:clientWidth={viewWidth}
    bind:clientHeight={viewHeight}
    style:--view-width="{viewWidth}px"
    onscroll={readEdges}
    onkeyup={tabbed}
  >
    <div class="content" bind:clientWidth={contentWidth}>
      {@render children()}
    </div>
  </div>
  {#if edges.before}
    <div class="fade" data-fade="before" aria-hidden="true" style:height="{viewHeight}px"></div>
  {/if}
  {#if edges.after}
    <div class="fade" data-fade="after" aria-hidden="true" style:height="{viewHeight}px"></div>
  {/if}
</div>

<style>
  /* As large as the scroller. Its own stacking context: what stays in view is over the fades. */
  .frame {
    position: relative;
    isolation: isolate;
    margin: calc(-1 * var(--space-xs));
  }

  .scroll {
    overflow: auto hidden;
    overscroll-behavior-x: none;
    /* Room for focus and selection outlines, which the scrolling would cut off. */
    padding: var(--space-xs);
    /* The width of a fade, which what is scrolled to keeps clear of (row-view.ts reads it). */
    scroll-padding-inline: var(--row-fade);
  }

  .content {
    min-width: max-content;
  }

  .fade {
    position: absolute;
    top: 0;
    width: var(--row-fade);
    pointer-events: none;
  }

  [data-fade='before'] {
    left: 0;
    background: linear-gradient(to right, var(--backdrop), transparent);
  }

  [data-fade='after'] {
    right: 0;
    background: linear-gradient(to left, var(--backdrop), transparent);
  }
</style>
