<script lang="ts">
  import type { PitchedPart, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { gridCells, partSequence } from '$core/readout';
  import type { GridCell } from '$core/readout';
  import { NO_SWING, swingOf, swungCellOf } from '$core/swing';
  import type { Swing } from '$core/swing';
  import { displayName } from '$core/theory';
  import { beatLength, stepsPerBar } from '$core/time';
  import type { Meter, Position, StepCount } from '$core/time';

  import { gridSwingLine } from './swing-copy.js';
  import { PART_CAPTIONS } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    chords: readonly Chord[];
    part: PitchedPart;
    /** The bar shown, counted from 0. */
    bar: number;
    meter: Meter;
    /** How many cells the bar is shown in. */
    cells: StepCount;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** The loop's swing. */
    swing?: Swing;
  }

  const { sequence, chords, part, bar, meter, cells, position, swing = NO_SWING }: Props = $props();
  /** The part's own: Off where the swing moves none of its notes. */
  const late = $derived(swingOf(partSequence(sequence, part).events, swing));
  const size = $derived(stepsPerBar(meter));
  const shown = $derived(gridCells({ sequence, part, bar, meter }, cells));
  const beatCount = $derived(size / beatLength(meter));
  const perBeat = $derived(cells / beatCount);
  /** A grid finer or coarser than sixteenths, whose beats wrap by the room their cells need. */
  const offSixteenths = $derived(cells !== size);
  /** An even beat's cells come in its two halves, which may take a row each. */
  const perGroup = $derived(perBeat % 2 === 0 ? perBeat / 2 : perBeat);
  const beats = $derived(
    Array.from({ length: beatCount }, (_, beat) => {
      const own = shown.slice(beat * perBeat, (beat + 1) * perBeat);

      return Array.from({ length: perBeat / perGroup }, (_, group) =>
        own.slice(group * perGroup, (group + 1) * perGroup),
      );
    }),
  );
  const playing = $derived(
    position === null ? null : swungCellOf(position, size, cells, late) - bar * cells,
  );
  const caption = $derived(
    `${PART_CAPTIONS[part]}, bar ${String(bar + 1)} of ${String(sequence.length / size)}`,
  );

  function label(cell: GridCell): string {
    const chord = chords[bar];

    if (part === 'chords' && cell.whole && chord !== undefined) return displayName(chord.symbol);

    return cell.names.map(displayName).join(' ');
  }
</script>

<figure data-part={part}>
  <figcaption>{caption}</figcaption>
  <div class="container">
    <div
      class="beats"
      class:off-sixteenths={offSixteenths}
      class:even-rows={offSixteenths}
      class:halves={beatCount % 2 === 0}
      role="list"
      style:--beat-cells={perBeat}
      style:--beat-count={beatCount}
    >
      {#each beats as beat, index (index)}
        <div class="beat" role="listitem">
          {#each beat as group, half (half)}
            <div class="group" style:--group-cells={group.length}>
              {#each group as cell (cell.index)}
                <div
                  class="cell"
                  data-kind={cell.kind}
                  data-accent={cell.accent}
                  aria-current={playing === cell.index ? 'step' : undefined}
                >
                  {label(cell)}
                </div>
              {/each}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </div>
  {#if late !== NO_SWING}
    <p class="hint">{gridSwingLine(late, cells, meter)}</p>
  {/if}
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

  figure > p {
    margin: var(--space-s) 0 0;
  }

  .container {
    container-type: inline-size;
  }

  .beats {
    --cell-gap: 2px;

    display: flex;
    gap: var(--space-s);
  }

  .beat {
    display: flex;
    flex: 1 1 0;
    gap: var(--cell-gap);
    min-width: 0;
  }

  /* On a grid of sixteenths the cells are laid out by their beat. */
  .group {
    display: contents;
  }

  /*
   * The least width of a cell off the grid of sixteenths, which holds the widest name of a note,
   * and of a beat of such cells with the gaps between them.
   */
  .off-sixteenths {
    --cell-least: 2rem;
    --beat-least: calc(var(--beat-cells) * (var(--cell-least) + var(--cell-gap)) - var(--cell-gap));
    --beat-gap: var(--space-s);

    display: grid;
  }

  .off-sixteenths .beat {
    flex-wrap: wrap;
  }

  .off-sixteenths .group {
    display: flex;
    flex: 1 1 calc(var(--group-cells) * (var(--cell-least) + var(--cell-gap)) - var(--cell-gap));
    gap: var(--cell-gap);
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

    .off-sixteenths {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
