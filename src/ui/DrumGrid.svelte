<!--
  One bar of the drums, to copy into a step sequencer: a row for each drum that plays and a cell
  for each cell of the beat, parted at the beats. Every bar is alike. It is no control: screen
  readers get a list in its place.
-->
<script lang="ts">
  import type { Sequence } from '$core/arrangement';
  import { strengthOf } from '$core/drums';
  import { rollRows } from '$core/readout';
  import { NO_SWING, swingOf, swungCellOf, unswung } from '$core/swing';
  import type { Swing } from '$core/swing';
  import type { Midi } from '$core/theory';
  import { cellOf, cellsPerBeat, stepsPerBar } from '$core/time';
  import type { Meter, Position, StepCount } from '$core/time';

  import { DRUMS_NAME, NO_DRUM_NOTE, drumLine, drumRowNames } from './drum-copy.js';
  import { gridSwingLine } from './swing-copy.js';

  interface Props {
    sequence: Sequence;
    meter: Meter;
    /** How many cells the beat shows a bar in. */
    cells: StepCount;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** The loop's swing. */
    swing?: Swing;
  }

  const { sequence, meter, cells, position, swing = NO_SWING }: Props = $props();

  const size = $derived(stepsPerBar(meter));
  const perBeat = $derived(cellsPerBeat(cells, meter));
  const own = $derived(sequence.events.filter((event) => event.part === 'drums'));
  /** Off for a beat in triplets, or one with no hit between two eighths. */
  const late = $derived(swingOf(own, swing));
  const playing = $derived(
    position === null ? null : swungCellOf(position, size, cells, late) % cells,
  );
  const firstBar = $derived(own.map(unswung).filter((event) => event.start < size));

  /**
   * A drum's row: in each cell of the bar the strength struck there, else null, and whether a hit
   * struck before it still rings there, as only the open hat does.
   */
  function rowOf(pitch: Midi) {
    const hits = firstBar
      .filter((event) => event.pitch === pitch)
      .map((event) => {
        const from = cellOf(event.start, size, cells);
        const to = from + Math.round((event.length * cells) / size);

        return { from, to, strength: strengthOf(event.velocity) };
      });

    return Array.from({ length: cells }, (_, index) => ({
      index,
      strength: hits.find(({ from }) => from === index)?.strength ?? null,
      held: hits.some(({ from, to }) => from < index && index < to),
    }));
  }

  const rows = $derived(
    drumRowNames(rollRows(sequence, 'drums') ?? []).map(({ pitch, drum, name, key }) => {
      const all = rowOf(pitch);
      const beats = Array.from({ length: cells / perBeat }, (_, beat) =>
        all.slice(beat * perBeat, (beat + 1) * perBeat),
      );
      const hits = all.flatMap(({ index, strength }) =>
        strength === null ? [] : [{ at: index + 1, strength }],
      );

      return { drum, name, key, beats, line: drumLine(drum, key, hits) };
    }),
  );
</script>

{#if rows.length === 0}
  <p>{NO_DRUM_NOTE}</p>
{:else}
  <figure data-part="drums" aria-label={DRUMS_NAME}>
    <div class="rows" aria-hidden="true">
      {#each rows as row (row.drum)}
        <div class="row" data-drum={row.drum}>
          <div class="name">
            <span>{row.name}</span>
            <span class="key">{row.key}</span>
          </div>
          <div class="beats">
            {#each row.beats as beat, index (index)}
              <div class="beat">
                {#each beat as cell (cell.index)}
                  <div
                    class="cell"
                    data-strength={cell.strength}
                    data-held={cell.held ? '' : undefined}
                    aria-current={playing === cell.index ? 'step' : undefined}
                  ></div>
                {/each}
              </div>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <ul class="visually-hidden">
      {#each rows as row (row.drum)}
        <li>{row.line}</li>
      {/each}
    </ul>
    {#if late !== NO_SWING}
      <p class="hint">{gridSwingLine(late, cells, meter)}</p>
    {/if}
  </figure>
{/if}

<style>
  figure {
    margin: 0;
  }

  p {
    margin: 0;
    color: var(--muted);
  }

  .hint {
    margin-top: var(--space-s);
  }

  /* One column of names, as wide as the widest, and the cells in what is left. */
  .rows {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--space-xs) var(--space-s);
  }

  .row {
    display: contents;
  }

  .name {
    display: flex;
    flex-direction: column;
    font-size: var(--small-text);
    line-height: 1.2;
  }

  .key {
    color: var(--muted);
  }

  .beats {
    display: flex;
    gap: var(--space-s);
    min-width: 0;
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
    border: var(--control-border);
    border-radius: var(--space-xs);
    background: var(--surface);
  }

  .cell[data-held] {
    background: color-mix(in srgb, var(--part) 25%, var(--surface));
  }

  .cell[data-strength='loud'] {
    border-color: var(--part);
    background: var(--part);
  }

  .cell[data-strength='normal'] {
    background: color-mix(in srgb, var(--part) 55%, var(--surface));
  }

  .cell[data-strength='soft'] {
    border-color: var(--part);
    box-shadow: inset 0 0 0 1px var(--part);
  }

  .cell[aria-current='step'] {
    outline: var(--marker-width) solid var(--text);
    outline-offset: 0;
  }
</style>
