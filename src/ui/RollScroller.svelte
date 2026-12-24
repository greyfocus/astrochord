<!--
  A part's notes, large enough to copy: one scroller both ways, the ruler staying at its top and
  the keyboard at its left. The drawing is hidden from screen readers, which get a list instead.
-->
<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { keyNames, rollRows } from '$core/readout';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position } from '$core/time';

  import { rowHeight, stepWidth } from './roll-fit.js';
  import RollKeys from './RollKeys.svelte';
  import RollNotes from './RollNotes.svelte';
  import RollRuler from './RollRuler.svelte';

  interface Props {
    part: Part;
    /** The part's own notes. */
    sequence: Sequence;
    chords: readonly Chord[];
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** The accessible name of the notes' area. */
    label: string;
  }

  const { part, sequence, chords, meter, position, label }: Props = $props();

  // Sizes on screen; 0 until measured.
  let viewWidth = $state(0);
  let viewHeight = $state(0);
  let keysWidth = $state(0);
  let rulerHeight = $state(0);
  /** The height of a line of names, which grows with the browser's text size. */
  let line = $state(0);

  const rows = $derived(rollRows(sequence));
  const names = $derived(keyNames(sequence));
  const bars = $derived(sequence.length / stepsPerBar(meter));
  const placed = $derived(
    [viewWidth, viewHeight, keysWidth, rulerHeight, line].every((size) => size > 0),
  );
  const step = $derived(placed ? stepWidth(viewWidth - keysWidth, bars, meter) : 0);
  const row = $derived(
    placed && rows ? rowHeight(viewHeight - rulerHeight, rows.high - rows.low + 1, line) : 0,
  );
</script>

<div class="roll-box">
  <!-- It takes focus so that the arrow keys scroll it. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class="roll-scroll"
    role="region"
    aria-label={label}
    tabindex="0"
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
            <RollKeys {rows} {names} rowHeight={row} />
          </div>
          {#if placed}
            <RollNotes
              {part}
              {sequence}
              {rows}
              {meter}
              {position}
              stepWidth={step}
              rowHeight={row}
            />
          {/if}
        </div>
      {/if}
    </div>
  </div>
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
    overflow: auto;
    overscroll-behavior: contain;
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
