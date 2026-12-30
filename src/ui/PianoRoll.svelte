<!--
  A loop's notes as bars on a time axis, as wide as its box: the drums' on a row for each drum,
  where a soft hit is a smaller mark. It is decoration: the step grid and Notes to copy carry the
  same notes as text.
-->
<script lang="ts">
  import type { NoteEvent, Sequence } from '$core/arrangement';
  import { strengthOf } from '$core/drums';
  import { pitchSpan, rollRows } from '$core/readout';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position } from '$core/time';

  interface Props {
    sequence: Sequence;
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
  }

  const { sequence, meter, position }: Props = $props();

  /** A narrower span is padded to an octave, so that one pitch does not fill the lane. */
  const MIN_ROWS = 12;
  /** The least a note is drawn high, in pixels, however many rows share the lane. */
  const MIN_NOTE_PIXELS = 3;
  /** The space after each note, in pixels, which parts it from one that follows at its pitch. */
  const NOTE_GAP_PIXELS = 1;
  /** The least a note is drawn wide, in pixels, however short it is. */
  const MIN_NOTE_WIDTH_PIXELS = 1;
  /**
   * How much of its row a drum's mark fills, so that the rows stay apart however low they are.
   */
  const HIT_SHARE = 0.75;
  const SOFT_HIT_SHARE = 0.4;

  // The box's size, which turns pixels into the drawing's own units; 0 until it is measured.
  let width = $state(0);
  let height = $state(0);

  const drums = $derived(sequence.events.some((event) => event.part === 'drums'));
  const drumRows = $derived(drums ? (rollRows(sequence, 'drums') ?? []) : []);
  const span = $derived(pitchSpan(sequence));
  const used = $derived(span === null ? 1 : span.high - span.low + 1);
  const rows = $derived(drums ? drumRows.length : Math.max(used, MIN_ROWS));
  /** The pitch whose row is the top one; the notes are centred in the rows. */
  const top = $derived((span === null ? 0 : span.high) + (rows - used) / 2);
  const tall = $derived(height === 0 ? 1 : Math.max((MIN_NOTE_PIXELS * rows) / height, 1));
  /** A pixel across, in steps; 0 until the box is measured. */
  const pixel = $derived(width === 0 ? 0 : sequence.length / width);
  const size = $derived(stepsPerBar(meter));

  /** A note's mark: centred on its row and kept inside the drawing. */
  function markOf({ pitch, velocity }: NoteEvent) {
    if (!drums) {
      const y = Math.min(Math.max(top - pitch + (1 - tall) / 2, 0), rows - tall);

      return { y, height: tall, strength: undefined };
    }

    const strength = strengthOf(velocity);
    const height = strength === 'soft' ? SOFT_HIT_SHARE : HIT_SHARE;

    return { y: drumRows.indexOf(pitch) + (1 - height) / 2, height, strength };
  }
  // A loop with no notes has only its words to show, which lines would cross.
  const bars = $derived(sequence.events.length === 0 ? 0 : sequence.length / size);
  const barLines = $derived(
    Array.from({ length: Math.max(bars - 1, 0) }, (_, i) => (i + 1) * size),
  );
</script>

<div bind:clientWidth={width} bind:clientHeight={height}>
  <svg aria-hidden="true" viewBox="0 0 {sequence.length} {rows}" preserveAspectRatio="none">
    {#each barLines as at (at)}
      <line class="bar-line" x1={at} x2={at} y1="0" y2={rows} />
    {/each}
    <!-- By index: an edit then moves the marks there are, where building most of them anew is slow. -->
    {#each sequence.events as event, index (index)}
      {@const mark = markOf(event)}
      <rect
        data-part={event.part}
        data-strength={mark.strength}
        data-pitch={event.pitch}
        data-length={event.length}
        x={event.start}
        y={mark.y}
        width={Math.max(event.length - NOTE_GAP_PIXELS * pixel, MIN_NOTE_WIDTH_PIXELS * pixel)}
        height={mark.height}
      />
    {/each}
    {#if position !== null}
      <line class="playhead" x1={position} x2={position} y1="0" y2={rows} />
    {/if}
  </svg>
</div>

<style>
  /* No border or padding: the time axis must be exactly as wide as the box. */
  svg {
    display: block;
    width: 100%;
    height: var(--lane-height);
  }

  rect[data-part] {
    fill: var(--part);
  }

  rect[data-strength='normal'],
  rect[data-strength='soft'] {
    opacity: 0.6;
  }

  .bar-line {
    stroke: var(--border);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  .playhead {
    stroke: var(--text);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
</style>
