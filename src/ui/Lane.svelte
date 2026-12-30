<!--
  One part's lane: its notes over the whole loop, on the columns of the tiles above it. The whole
  lane is the button that opens the part's notes, but for the dot at its start, which switches the
  part off and on, and two buttons at its end: its sound, and ⤢, which shows the notes large.
-->
<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import { partSequence } from '$core/readout';
  import type { Shape, SoundInfo } from '$core/sound';
  import type { Meter, Position } from '$core/time';

  import { NO_DRUM_NOTE } from './drum-copy.js';
  import LaneExpand from './LaneExpand.svelte';
  import LaneSound from './LaneSound.svelte';
  import LaneSwitch from './LaneSwitch.svelte';
  import { LANE_NAMES, OFF_LANE_NOTES } from './part-copy.js';
  import PianoRoll from './PianoRoll.svelte';
  import { laneKey } from './reveal.svelte.js';
  import type { PartSide } from './reveal.svelte.js';
  import { EMPTY_LANE_NOTE } from './stage-copy.js';

  interface Props {
    part: Part;
    /** How many bars the loop has. */
    bars: number;
    /** The whole loop to draw, of which the lane draws its part's events. */
    sequence: Sequence;
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    on: boolean;
    notice: string | null;
    sound: SoundInfo;
    /** Null for the drums, which have none. */
    shape: Shape | null;
    /** Which of the part's details is open. */
    side: PartSide | null;
    /** Whether an open sheet concerns something else. */
    hidden: boolean;
    /** Whether another part's panel covers it. */
    inert: boolean;
    onopen: (side: PartSide, opener: HTMLElement) => void;
    ontoggle: () => void;
    onexpand: (opener: HTMLElement) => void;
  }

  const {
    part,
    bars,
    sequence,
    meter,
    position,
    on,
    notice,
    sound,
    shape,
    side,
    hidden,
    inert,
    onopen,
    ontoggle,
    onexpand,
  }: Props = $props();

  const notes = $derived(partSequence(sequence, part));
</script>

<div
  class="lane"
  data-part={part}
  {hidden}
  {inert}
  style:grid-column={bars > 0 ? `1 / span ${String(bars)}` : '1 / -1'}
>
  <LaneSwitch {part} {on} {ontoggle} />
  <button
    type="button"
    data-focus-key={laneKey(part)}
    aria-expanded={side === 'notes'}
    onclick={(event) => {
      onopen('notes', event.currentTarget);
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
      {:else if part === 'drums' && notes.events.length === 0}
        <span class="note"><span>{NO_DRUM_NOTE}</span></span>
      {/if}
    </span>
  </button>
  <!-- After the lane's button, in the order they read and take Tab. -->
  <LaneSound
    {part}
    {on}
    {sound}
    {shape}
    expanded={side === 'sound'}
    onopen={(opener: HTMLElement) => {
      onopen('sound', opener);
    }}
  />
  <!-- Drums with none left playing have nothing to show large. -->
  {#if on && bars > 0 && (part !== 'drums' || notes.events.length > 0)}
    <LaneExpand {part} {onexpand} />
  {/if}
</div>

<style>
  /* One cell, which the button fills and the others lie over. */
  .lane {
    --head-height: var(--lane-head-height, 2.25rem);
    --head-padding: calc((var(--head-height) - 1lh) / 2);
    font-size: var(--small-text);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    /* Its text never widens the columns. */
    contain: inline-size;
    min-height: var(--touch-target);
    /* Where it stands at the top, over its panel: the selected outline shows. */
    scroll-margin-top: calc(env(safe-area-inset-top, 0px) + 0.375rem);
    /* Half a column gap over each side, so each bar line falls midway between two tiles. */
    margin: 0 calc(var(--column-gap) / -2);
    /* Painted no wider than the tiles, though its box is. */
    background: linear-gradient(var(--lane), var(--lane)) center / calc(100% - var(--column-gap))
      no-repeat;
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
    /* Of what shows of a long row, and of the lane, it leaves the two buttons their room at the right. */
    box-sizing: border-box;
    max-width: calc(
      min(100%, var(--view-width, 100vw) - 2 * var(--space-xs)) - 2 * var(--tool-width)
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
