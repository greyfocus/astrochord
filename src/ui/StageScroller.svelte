<!--
  The row's sideways scroller, with a fade at each edge the row goes past. It brings into view
  what has just changed: a chord added, the open card's chord, and a tile reached with Tab. While
  the loop plays it turns the page at the edge, unless the user holds the row or looks elsewhere.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Snippet } from 'svelte';

  import type { Progression } from '$state/progression';

  import { rowChange } from './row-change.js';
  import { RowFollow } from './row-follow.js';
  import { holdRow } from './row-hold.js';
  import { bringIntoView, bringTileIntoView, edgesOf, inView, turnPage } from './row-view.js';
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
  /** As last seen: after a change of widths or chords, where the playing tile was before it. */
  let playingInView = false;
  /** Where the user or this code last left the row, to put it back after a change of width. */
  let place = 0;

  const follow = new RowFollow({
    view: (index) => inView(scroller, index),
    turnTo: (index) => {
      turnPage(scroller, index);
      readRow();
    },
    bars: () => progression.length,
    cardOpen: () => selected !== null,
  });

  function readPlaying(): void {
    playingInView = inView(scroller, current) !== 'none';
  }

  /** Where the row now stands is where it is to stay. */
  function readRow(): void {
    if (scroller) place = scroller.scrollLeft;

    readPlaying();
  }

  /** The same after a scroll or a new width, unless the browser moved the row to lay it out. */
  function readUnlessLayout(): void {
    // A width not told yet: the browser is laying the page out anew, and this scroll is its own.
    if (scroller?.clientWidth !== viewWidth) return;

    // Short of its place and at the row's end: this width, perhaps a passing one, has no room
    // to stay there.
    if (scroller.scrollLeft < place && !edgesOf(scroller).after) return;

    readRow();
  }

  function bringOpenOrPlaying(): void {
    bringIntoView(scroller, selected ?? (playingInView ? current : null));
  }

  function scrolled(): void {
    readEdges();
    readUnlessLayout();
  }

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

  // The browser may have moved the row while the layout changed: it goes back to its place, and
  // on from there to what the new edges are to keep in view.
  $effect(() => {
    if (viewWidth === 0) return;

    untrack(() => {
      scroller?.scrollTo({ left: place });
      bringOpenOrPlaying();
      readUnlessLayout();
    });
  });

  // What the chords changed is brought in: a chord added at the end, the open card's chord
  // (moved or added from it), the playing one.
  $effect(() => {
    const now = progression;
    // Not only the progression: a new scale renames the chords, which moves their tiles.
    const changes = [now, tileText];
    const change = rowChange(chordsBefore, now);

    chordsBefore = now;

    untrack(() => {
      if (change === 'appended') bringIntoView(scroller, now.length - 1);
      else if (change === 'replaced') scroller?.scrollTo({ left: 0 });
      else if (changes.length > 0) bringOpenOrPlaying();

      // Such a change can show the playing tile, or shorten the row, with no scroll event.
      readRow();
    });
  });
  $effect(() => {
    bringIntoView(scroller, selected);
  });
  $effect(() => {
    const bar = current;

    // Only a new bar turns the page: tracked, a card that closes or a chord added would too.
    untrack(() => {
      follow.barChanged(bar);
      readPlaying();
    });
  });
  $effect(() => (scroller ? holdRow(scroller, follow) : undefined));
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
    onscroll={scrolled}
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
