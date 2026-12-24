<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { gridCells } from '$core/readout';
  import type { GridCell } from '$core/readout';
  import { displayName } from '$core/theory';
  import { beatLength, cellOf, stepsPerBar } from '$core/time';
  import type { Meter, Position, StepCount } from '$core/time';

  import { PART_CAPTIONS } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    chords: readonly Chord[];
    part: Part;
    /** The bar shown, counted from 0. */
    bar: number;
    meter: Meter;
    /** How many cells the bar is shown in. */
    cells: StepCount;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
  }

  const { sequence, chords, part, bar, meter, cells, position }: Props = $props();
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
  const playing = $derived(position === null ? null : cellOf(position, size, cells) - bar * cells);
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
      role="list"
      style:--beat-cells={perBeat}
      style:--beat-count={beatCount}
      style:--short-row={beatCount % 2 === 0 ? 'calc((100% - var(--space-s)) / 2)' : '100%'}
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
   * and the widths of a beat and of a bar of such cells with the gaps between them.
   */
  .off-sixteenths {
    --cell-least: 2rem;
    --beat-least: calc(var(--beat-cells) * (var(--cell-least) + var(--cell-gap)) - var(--cell-gap));
    --bar-least: calc(var(--beat-count) * (var(--beat-least) + var(--space-s)) - var(--space-s));

    display: grid;
    /*
     * All beats on one row, or half an even number of them, or one: when the bar does not fit, the
     * large factor makes a column at least --short-row wide.
     */
    grid-template-columns: repeat(
      auto-fit,
      minmax(
        min(100%, max(var(--beat-least), min(var(--short-row), (var(--bar-least) - 100%) * 9999))),
        1fr
      )
    );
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
