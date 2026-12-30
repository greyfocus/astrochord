<!--
  The part's notes as bars over rows and time lines, and the playhead. A note is named where it
  starts and at each bar line it rings across. A name is drawn twice at one place, under its note
  and, clipped by it, inside it, so that it can run on past the note's end.
-->
<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import { strengthOf } from '$core/drums';
  import { barsOf, gridLine, rollNames } from '$core/readout';
  import type { GridLine } from '$core/readout';
  import { displayName } from '$core/theory';
  import type { Midi } from '$core/theory';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position, StepCount } from '$core/time';

  import { afterFrame } from './after-frame.js';
  import { isBlackKey } from './keys.js';
  import RollName from './RollName.svelte';

  interface Props {
    part: Part;
    sequence: Sequence;
    /** From the top. */
    rows: readonly Midi[];
    meter: Meter;
    /** How many cells a bar is shown in: a line stands before each. */
    cells: StepCount;
    stepWidth: number;
    rowHeight: number;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** The first bar in view, asked for as the first batch is drawn. */
    firstBar: () => number;
  }

  const { part, sequence, rows, meter, cells, stepWidth, rowHeight, position, firstBar }: Props =
    $props();

  /**
   * The most notes added to the drawing at once. A long loop's come in batches, with room between
   * them for the player to schedule the notes to come.
   */
  const BATCH = 24;

  /** The space after each note, in pixels, which parts it from one that follows on its row. */
  const NOTE_GAP = 1;

  /** The drums' rows are no keys: none is darker, and their hits have no names. */
  const drums = $derived(part === 'drums');
  const places = $derived(drums ? [] : rollNames(sequence, meter));

  const total = $derived(sequence.events.length);
  /*
   * The first bar in view when drawing begins: not before, as the roll has yet to move to where
   * it opens when this is made.
   */
  let openingBar = $state<number | null>(null);
  /**
   * Each note's turn to be drawn: first those ringing into the opening bar, then from the first
   * note that starts in it or later, on and round to the start.
   */
  const turns = $derived.by(() => {
    const bar = openingBar ?? 0;
    const bars = sequence.events.map((event) => barsOf(event, stepsPerBar(meter)));
    const ringing = [...bars.keys()].filter((i) => {
      const own = bars[i];

      return own !== undefined && own.first < bar && bar <= own.last;
    });
    const from = Math.max(
      0,
      bars.findIndex(({ first }) => first >= bar),
    );
    const onwards = bars.map((_, i) => (from + i) % total);

    return new Map([...new Set([...ringing, ...onwards])].map((index, turn) => [index, turn]));
  });
  let drawn = $state(0);

  const isDrawn = (index: number): boolean => (turns.get(index) ?? total) < drawn;

  // A batch more each frame.
  $effect(() => {
    if (drawn >= total) return;

    const next = Math.min(total, drawn + BATCH);

    return afterFrame(() => {
      openingBar ??= firstBar();
      drawn = next;
    });
  });

  /** One path for each kind of line, the fainter first. */
  const lines = $derived.by(() => {
    const paths: Record<GridLine, string> = { step: '', count: '', half: '', bar: '' };
    const size = stepsPerBar(meter);

    for (let cell = 0; cell < (sequence.length / size) * cells; cell += 1) {
      paths[gridLine(cell, cells, meter)] +=
        `M${String((cell * size) / cells)} 0V${String(rows.length)}`;
    }

    return Object.entries(paths);
  });
</script>

{#snippet names(start: Position, own: (typeof places)[number])}
  {#each own as place, turn (turn)}
    <div
      class="place"
      style:left="{(place.at - start) * stepWidth}px"
      style:width="{place.room * stepWidth}px"
      style:height="{rowHeight}px"
    >
      <RollName text={displayName(place.name)} />
    </div>
  {/each}
{/snippet}

<div
  class="notes"
  data-part={part}
  style:width="{sequence.length * stepWidth}px"
  style:height="{rows.length * rowHeight}px"
>
  {#each rows as pitch (pitch)}
    <div
      class="row"
      class:black={!drums && isBlackKey(pitch)}
      data-row={pitch}
      style:height="{rowHeight}px"
    ></div>
  {/each}
  <svg viewBox="0 0 {sequence.length} {rows.length}" preserveAspectRatio="none">
    {#each lines as [kind, path] (kind)}
      <path data-line={kind} d={path} />
    {/each}
  </svg>
  <!-- By index, as in the lanes: an edit then moves the notes there are. -->
  {#each sequence.events as event, index (index)}
    {#if isDrawn(index)}
      {@const own = places[index] ?? []}
      {@const last = own.at(-1)}
      {@const slotSteps = last ? last.at + last.room - event.start : event.length}
      <div
        class="slot"
        style:left="{event.start * stepWidth}px"
        style:top="{rows.indexOf(event.pitch) * rowHeight}px"
        style:width="{slotSteps * stepWidth}px"
        style:height="{rowHeight}px"
      >
        {@render names(event.start, own)}
        <div
          class="note"
          data-note
          data-pitch={event.pitch}
          data-step={event.start}
          data-strength={drums ? strengthOf(event.velocity) : undefined}
          style:width="{event.length * stepWidth - NOTE_GAP}px"
        >
          <div class="ink">{@render names(event.start, own)}</div>
        </div>
      </div>
    {/if}
  {/each}
  {#if position !== null}
    <div class="playhead" style:transform="translateX({position * stepWidth}px)"></div>
  {/if}
</div>

<style>
  .notes {
    position: relative;
    overflow: hidden;
    font-weight: bold;
  }

  .row {
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
    background: var(--surface);
  }

  .row.black {
    background: var(--ink);
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  path {
    fill: none;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  [data-line='step'] {
    stroke: color-mix(in srgb, var(--border) 60%, transparent);
  }

  [data-line='count'] {
    stroke: var(--border);
  }

  [data-line='half'] {
    stroke: color-mix(in srgb, var(--muted) 60%, var(--border));
    stroke-width: 2;
  }

  [data-line='bar'] {
    stroke: var(--muted);
    stroke-width: 2;
  }

  /*
   * Its size is set, so the browser can skip what is in it while it is out of view: most of a long
   * loop is, and laying that out too would hold the page up on opening and switching.
   */
  .slot {
    position: absolute;
    content-visibility: auto;
  }

  .note {
    position: absolute;
    top: 1px;
    bottom: 1px;
    left: 0;
    overflow: hidden;
    border-radius: 2px;
    background: var(--part);
    color: var(--ink);
  }

  .note[data-strength='normal'] {
    background: color-mix(in srgb, var(--part) 55%, var(--surface));
  }

  .note[data-strength='soft'] {
    background: var(--surface);
    box-shadow: inset 0 0 0 2px var(--part);
  }

  .place {
    position: absolute;
    top: 0;
  }

  /* At its row's top, a pixel above the note's: just where the names under it are. */
  .ink {
    position: absolute;
    top: -1px;
    left: 0;
  }

  .playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 2px;
    background: var(--text);
  }
</style>
