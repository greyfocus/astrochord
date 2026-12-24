<!--
  One part's lane: its notes over the whole loop, on the columns of the tiles above it. The whole
  lane is the button that opens the part's sheet, but for the dot at its start, which switches the
  part off and on, and the ⤢ at its end, which shows the notes large.
-->
<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import { partSequence } from '$core/readout';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position } from '$core/time';

  import LaneExpand from './LaneExpand.svelte';
  import LaneSwitch from './LaneSwitch.svelte';
  import { LANE_NAMES, OFF_LANE_NOTES } from './part-copy.js';
  import PianoRoll from './PianoRoll.svelte';
  import { laneKey } from './reveal.svelte.js';
  import { EMPTY_LANE_NOTE } from './stage-copy.js';

  interface Props {
    part: Part;
    /** The whole loop; the lane draws its part's events. */
    sequence: Sequence;
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    on: boolean;
    notice: string | null;
    /** Whether the part's sheet is open. */
    expanded: boolean;
    /** Whether an open sheet concerns something else. */
    hidden: boolean;
    onopen: (opener: HTMLElement) => void;
    ontoggle: () => void;
    onexpand: (opener: HTMLElement) => void;
  }

  const {
    part,
    sequence,
    meter,
    position,
    on,
    notice,
    expanded,
    hidden,
    onopen,
    ontoggle,
    onexpand,
  }: Props = $props();

  const bars = $derived(sequence.length / stepsPerBar(meter));
  const notes = $derived(partSequence(sequence, part));
</script>

<div class="lane" {hidden} style:grid-column={bars > 0 ? `1 / span ${String(bars)}` : '1 / -1'}>
  <LaneSwitch {part} {on} {ontoggle} />
  <button
    type="button"
    data-focus-key={laneKey(part)}
    aria-expanded={expanded}
    onclick={(event) => {
      onopen(event.currentTarget);
    }}
  >
    <span class="head">
      <span>{LANE_NAMES[part]} <span aria-hidden="true">▸</span></span>
      {#if notice !== null}
        <span class="notice">{notice}</span>
      {/if}
    </span>
    <span class="roll">
      <PianoRoll sequence={notes} {meter} {position} />
      {#if !on}
        <span class="note"><span>{OFF_LANE_NOTES[part]}</span></span>
      {:else if bars === 0}
        <span class="note"><span>{EMPTY_LANE_NOTE}</span></span>
      {/if}
    </span>
  </button>
  <!-- After the lane's button, in the order the three read and take Tab. -->
  {#if on && bars > 0}
    <LaneExpand {part} {onexpand} />
  {/if}
</div>

<style>
  /* One cell, which the button fills and the dot and ⤢ lie over. */
  .lane {
    --head-padding: var(--space-xs);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    /* Its text never widens the columns. */
    contain: inline-size;
    min-height: var(--touch-target);
    /* Half a column gap over each side, so each bar line falls midway between two tiles. */
    margin: 0 calc(var(--column-gap) / -2);
    /* Painted no wider than the tiles, though its box is. */
    background: linear-gradient(var(--lane), var(--lane)) center / calc(100% - var(--column-gap))
      no-repeat;
  }

  :global(main.short) .lane {
    --head-padding: 0px;
  }

  .lane[hidden] {
    display: none;
  }

  .lane > :global(*) {
    grid-area: 1 / 1;
  }

  .lane > :global([role='switch']) {
    align-self: start;
    justify-self: start;
  }

  button {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    outline-offset: 0;
  }

  button[aria-expanded='true'] {
    outline: var(--marker-width) solid var(--selected);
  }

  /* After the selected outline: focus shows on an open lane too. */
  button:focus-visible {
    outline: calc(2 * var(--marker-width)) double var(--text);
  }

  /* In view while a long row scrolls sideways under it, over the row's fades. */
  .head {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-s);
    align-self: flex-start;
    position: sticky;
    left: 0;
    z-index: 1;
    /* Of what shows of a long row, and of the lane, it leaves ⤢ its room at the right. */
    box-sizing: border-box;
    max-width: calc(
      min(100%, var(--view-width, 100vw) - 2 * var(--space-xs)) - var(--touch-target)
    );
    /* At the left, none of the name is under the dot. */
    padding: var(--head-padding) var(--space-s) var(--head-padding) var(--touch-target);
    font-size: var(--small-text);
  }

  .notice {
    color: var(--muted);
  }

  .roll {
    display: block;
    clip-path: inset(0 calc(var(--column-gap) / 2));
    position: relative;
  }

  .note {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    color: var(--muted);
    font-size: var(--small-text);
    text-align: center;
  }

  /*
   * As wide as what shows of a long row, and in view while it scrolls sideways. It is under the
   * fades, so its words keep clear of them.
   */
  .note span {
    position: sticky;
    left: 0;
    box-sizing: border-box;
    width: min(100%, calc(var(--view-width, 100vw) - 2 * var(--space-xs)));
    padding: 0 var(--row-fade);
  }
</style>
