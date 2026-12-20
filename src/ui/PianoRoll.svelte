<script lang="ts">
  import type { Sequence } from '$core/arrangement';
  import { pitchSpan } from '$core/readout';
  import { displayName } from '$core/theory';
  import type { Midi } from '$core/theory';
  import { stepsPerBar } from '$core/time';
  import type { Meter, Position } from '$core/time';

  import { PART_CAPTIONS } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
  }

  const { sequence, meter, position }: Props = $props();
  const span = $derived(pitchSpan(sequence));
  const high = $derived(span === null ? 0 : span.high);
  const rows = $derived(span === null ? 0 : span.high - span.low + 1);
  const size = $derived(stepsPerBar(meter));
  const bars = $derived(sequence.length / size);
  const barLines = $derived(
    Array.from({ length: Math.max(bars - 1, 0) }, (_, i) => (i + 1) * size),
  );
  const label = $derived(
    span === null
      ? ''
      : `Piano roll: ${String(bars)} ${bars === 1 ? 'bar' : 'bars'}, notes from ${nameOf(span.low)} to ${nameOf(span.high)}`,
  );

  /** How the first note of this pitch is spelled, with its octave. */
  function nameOf(pitch: Midi): string {
    return sequence.events
      .filter((e) => e.pitch === pitch)
      .slice(0, 1)
      .map((e) => displayName(e.name))
      .join('');
  }
</script>

<section aria-labelledby="roll-title">
  <h2 id="roll-title">Piano roll</h2>
  <svg
    role="img"
    aria-label={label}
    viewBox="0 0 {sequence.length} {rows}"
    preserveAspectRatio="none"
    style:height="calc({rows} * var(--roll-row-height))"
  >
    {#each barLines as at (at)}
      <line class="bar-line" x1={at} x2={at} y1="0" y2={rows} />
    {/each}
    {#each sequence.events as event (`${event.part}:${String(event.step)}:${String(event.pitch)}`)}
      <rect
        data-part={event.part}
        data-pitch={event.pitch}
        x={event.step}
        y={high - event.pitch}
        width={event.length}
        height="1"
      />
    {/each}
    {#if position !== null}
      <line class="playhead" x1={position} x2={position} y1="0" y2={rows} />
    {/if}
  </svg>
  <p class="legend">
    <span class="chords">{PART_CAPTIONS.chords}</span>
    <span class="arp">{PART_CAPTIONS.arp}</span>
  </p>
</section>

<style>
  svg {
    display: block;
    width: 100%;
    background: var(--surface);
    border: var(--control-border);
  }

  /* An edge in the roll's own colour parts notes that follow on at one pitch. */
  rect {
    stroke: var(--surface);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }

  rect[data-part='chords'] {
    fill: var(--chord-part);
  }

  rect[data-part='arp'] {
    fill: var(--arp-part);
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

  .legend {
    display: flex;
    gap: var(--space-m);
    margin: var(--space-xs) 0 0;
    font-size: var(--small-text);
    color: var(--muted);
  }

  .legend span::before {
    content: '';
    display: inline-block;
    width: 0.8em;
    height: 0.8em;
    margin-right: var(--space-xs);
    background: var(--swatch);
  }

  .chords {
    --swatch: var(--chord-part);
  }

  .arp {
    --swatch: var(--arp-part);
  }
</style>
