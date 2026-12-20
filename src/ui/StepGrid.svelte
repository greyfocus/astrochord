<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { gridCells } from '$core/readout';
  import type { GridCell } from '$core/readout';
  import { displayName } from '$core/theory';
  import { beatLength, stepsPerBar } from '$core/time';
  import type { Meter, Position } from '$core/time';

  import { PART_CAPTIONS } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    chords: readonly Chord[];
    part: Part;
    /** The bar shown, counted from 0. */
    bar: number;
    meter: Meter;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
  }

  const { sequence, chords, part, bar, meter, position }: Props = $props();
  const size = $derived(stepsPerBar(meter));
  const cells = $derived(gridCells(sequence, part, bar, meter));
  const beats = $derived(
    Array.from({ length: size / beatLength(meter) }, (_, beat) =>
      cells.slice(beat * beatLength(meter), (beat + 1) * beatLength(meter)),
    ),
  );
  const playing = $derived(position === null ? null : Math.floor(position) - bar * size);
  const caption = $derived(
    `${PART_CAPTIONS[part]}, bar ${String(bar + 1)} of ${String(sequence.length / size)}`,
  );

  function label(cell: GridCell): string {
    const chord = chords[bar];

    if (part === 'chords' && cell.whole && chord !== undefined) return displayName(chord.symbol);

    return cell.names.map(displayName).join(' ');
  }
</script>

<figure style:--part={part === 'chords' ? 'var(--chord-part)' : 'var(--arp-part)'}>
  <figcaption>{caption}</figcaption>
  <div class="container">
    <div class="beats" role="list">
      {#each beats as beat, index (index)}
        <div class="beat" role="listitem">
          {#each beat as cell (cell.step)}
            <div
              class="cell"
              data-kind={cell.kind}
              data-accent={cell.accent}
              aria-current={playing === cell.step ? 'step' : undefined}
            >
              {label(cell)}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </div>
</figure>

<style>
  figure {
    margin: 0;
  }

  figcaption {
    margin-bottom: var(--space-xs);
    font-size: var(--small-text);
    color: var(--muted);
  }

  .container {
    container-type: inline-size;
  }

  .beats {
    display: flex;
    gap: var(--space-s);
  }

  .beat {
    display: flex;
    flex: 1 1 0;
    gap: 2px;
    min-width: 0;
  }

  .cell {
    box-sizing: border-box;
    flex: 1 1 0;
    min-width: 0;
    height: var(--step-size);
    padding: 2px;
    overflow: hidden;
    border: var(--control-border);
    border-radius: var(--space-xs);
    background: var(--surface);
    font-size: var(--cell-text-size);
    line-height: 1.1;
    text-align: center;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .cell[data-kind='held'] {
    background: color-mix(in srgb, var(--part) 25%, var(--surface));
  }

  .cell[data-kind='start'] {
    background: var(--part);
    color: var(--ink);
  }

  .cell[data-accent='true'] {
    box-shadow: inset var(--marker-width) 0 0 var(--ink);
    font-weight: bold;
  }

  .cell[aria-current='step'] {
    outline: var(--marker-width) solid var(--text);
    outline-offset: 1px;
  }

  @container (max-width: 30rem) {
    .beats {
      flex-direction: column;
    }
  }
</style>
