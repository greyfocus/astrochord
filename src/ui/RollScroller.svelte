<!--
  A part's notes, large enough to copy: one scroller both ways, the ruler staying at its top and
  the keyboard at its left. It opens at a given bar and turns the page with the loop, and an edge
  with notes beyond it fades. The drawing is hidden from screen readers, which get a list instead.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { keyNames, rollRows } from '$core/readout';
  import { NO_SWING } from '$core/swing';
  import type { Swing } from '$core/swing';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position, StepCount } from '$core/time';

  import { rowHeight, stepWidth } from './roll-fit.js';
  import { RollMotion } from './roll-motion.svelte.js';
  import type { RollLayout } from './roll-motion.svelte.js';
  import RollFades from './RollFades.svelte';
  import RollKeys from './RollKeys.svelte';
  import RollNotes from './RollNotes.svelte';
  import RollRuler from './RollRuler.svelte';
  import RowLabels from './RowLabels.svelte';
  import { holdRow } from './row-hold.js';

  interface Props {
    part: Part;
    /** The part's own notes. */
    sequence: Sequence;
    chords: readonly Chord[];
    meter: Meter;
    /** How many cells a bar is shown in. */
    cells: StepCount;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** The accessible name of the notes' area. */
    label: string;
    /** The bar playing; null when stopped. */
    current: number | null;
    /** The bar to open at. */
    opensAt: number;
    /** The part's own swing: Off where it moves none of its notes. */
    swing?: Swing;
  }

  const {
    part,
    sequence,
    chords,
    meter,
    cells,
    position,
    label,
    current,
    opensAt,
    swing = NO_SWING,
  }: Props = $props();

  let scroller = $state<HTMLElement>();

  // Sizes on screen; 0 until measured.
  let viewWidth = $state(0);
  let viewHeight = $state(0);
  let keysWidth = $state(0);
  let rulerHeight = $state(0);
  /** The height of a line of names, which grows with the browser's text size. */
  let line = $state(0);

  // Derived, so that the layout is new only when what it holds is, not whenever a prop is set.
  const notes = $derived(sequence);
  const barSteps = $derived(stepsPerBar(meter));
  const rows = $derived(rollRows(notes, part));
  const names = $derived(keyNames(notes, meter));
  const bars = $derived(notes.length / barSteps);
  const placed = $derived(
    [viewWidth, viewHeight, keysWidth, rulerHeight, line].every((size) => size > 0),
  );
  const step = $derived(placed ? stepWidth(viewWidth - keysWidth, bars, meter) : 0);
  const row = $derived(placed && rows ? rowHeight(viewHeight - rulerHeight, rows.length, line) : 0);
  const layout = $derived<RollLayout | null>(
    placed && rows && scroller
      ? {
          scroller,
          sequence: notes,
          rows,
          barSteps,
          viewWidth,
          viewHeight,
          keysWidth,
          rulerHeight,
          stepWidth: step,
          rowHeight: row,
        }
      : null,
  );
  const motion = new RollMotion(
    () => layout,
    () => current,
    untrack(() => opensAt),
  );

  /** After what is drawn has its new sizes, which the drawing's parts get after this one. */
  function onceDrawn(move: () => void): void {
    void tick().then(move);
  }

  // Each new layout; RollMotion has the rule for what it moves.
  $effect(() => {
    if (layout) {
      onceDrawn(() => {
        motion.changed();
      });
    }
  });
  $effect(() => {
    const bar = current;

    // Only a new bar turns the page.
    onceDrawn(() => {
      motion.barChanged(bar);
    });
  });
  $effect(() => (scroller ? holdRow(scroller, motion) : undefined));
</script>

<div class="roll-box">
  <!-- It takes focus so that the arrow keys scroll it. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class="roll-scroll"
    role="region"
    aria-label={label}
    tabindex="0"
    bind:this={scroller}
    onscroll={() => {
      motion.read();
    }}
    bind:clientWidth={viewWidth}
    bind:clientHeight={viewHeight}
  >
    <div class="content" class:placed aria-hidden="true" style:--keys-width="{keysWidth}px">
      <span class="probe" bind:offsetHeight={line}>C</span>
      {#if rows}
        <div class="top" bind:offsetHeight={rulerHeight}>
          <div class="corner"></div>
          <RollRuler {bars} {chords} {meter} stepWidth={step} />
        </div>
        <div class="body">
          <div class="side" bind:offsetWidth={keysWidth}>
            {#if part === 'drums'}
              <RowLabels {rows} rowHeight={row} />
            {:else}
              <RollKeys {rows} {names} rowHeight={row} />
            {/if}
          </div>
          {#if placed}
            <!-- Another part's notes come afresh, from the bar in view. -->
            {#key part}
              <RollNotes
                {part}
                sequence={notes}
                {rows}
                {meter}
                {cells}
                {position}
                stepWidth={step}
                rowHeight={row}
                firstBar={() => motion.first}
                {swing}
              />
            {/key}
          {/if}
        </div>
      {/if}
    </div>
  </div>
  <RollFades
    edges={motion.edges}
    top={rulerHeight}
    left={keysWidth}
    width={viewWidth - keysWidth}
    height={viewHeight}
  />
  <div class="ring"></div>
</div>

<style>
  /* What is drawn over the scroller lies in this box; its layers stay inside it. */
  .roll-box {
    position: relative;
    isolation: isolate;
    width: 100%;
    height: 100%;
  }

  .roll-scroll {
    /* The name size follows the browser's text size, but never goes under what can be read. */
    --name-size: max(12px, 0.75rem);
    --name-line: 1.2;
    /* How far a label starts into its bar or count. */
    --name-inset: 2px;

    width: 100%;
    height: 100%;
    /*
     * The bar up and down is there for rows that fit too: it keeps the width, and so the sideways
     * place, when another part is chosen.
     */
    overflow: auto scroll;
    overscroll-behavior: contain;
    /* The height of a fade, which what is scrolled to keeps clear of (roll-motion reads it). */
    scroll-padding-block: var(--row-fade);
    font-size: var(--name-size);
    outline: none;
  }

  /*
   * The focus ring, over the drawing: the scroller's own outline would be hidden under its sticky
   * parts, or fall outside the window.
   */
  .ring {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
  }

  .roll-scroll:focus-visible + .ring {
    outline: calc(2 * var(--marker-width)) double var(--text);
    outline-offset: calc(-2 * var(--marker-width));
  }

  /* Hidden, not absent, until its parts are measured and placed. */
  .content {
    width: max-content;
    visibility: hidden;
  }

  .placed {
    visibility: visible;
  }

  .probe {
    position: absolute;
    display: block;
    line-height: var(--name-line);
    visibility: hidden;
  }

  .top {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    background: var(--ink);
    box-shadow: 0 1px 0 var(--border);
  }

  .corner {
    position: sticky;
    left: 0;
    z-index: 1;
    flex: none;
    width: var(--keys-width);
    background: var(--ink);
  }

  .body {
    display: flex;
    align-items: flex-start;
  }

  .side {
    position: sticky;
    left: 0;
    z-index: 1;
    flex: none;
  }
</style>
