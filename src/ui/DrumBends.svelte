<!--
  A line for each drum, Kick first: how many hits in place of the beat's own, and how far they
  are moved. The values shown are fitted to the bar; those kept stay as they were chosen.
-->
<script lang="ts">
  import { fittedHits, fittedRotate } from '$core/arpeggio';
  import { DRUMS } from '$core/drums';
  import type { BentDrum, Drum } from '$core/drums';
  import type { StepCount } from '$core/time';

  import {
    AS_THE_BEAT_LABEL,
    BEND_HITS_HINT,
    BEND_ROTATE_HINT,
    DRUM_NAMES,
    NO_HITS_LABEL,
  } from './drum-copy.js';
  import { HITS_LABEL, hitsLabel, ROTATE_LABEL } from './part-copy.js';
  import SelectField from './SelectField.svelte';

  interface Props {
    /** The bent drums, Kick first. */
    bent: readonly BentDrum[];
    /** How many cells the beat has in a bar. */
    cells: StepCount;
    onchange: (bent: readonly BentDrum[]) => void;
  }

  const { bent, cells, onchange }: Props = $props();

  const FROM_KICK = [...DRUMS].reverse();
  /** The options of Hits ahead of the counts: the beat's own, then none. */
  const AS_THE_BEAT = 0;

  const hitOptions = $derived([
    AS_THE_BEAT_LABEL,
    NO_HITS_LABEL,
    ...Array.from({ length: cells }, (_, index) => hitsLabel(index + 1, cells)),
  ]);
  const rotateOptions = $derived(Array.from({ length: cells }, (_, index) => String(index)));

  const lines = $derived(
    FROM_KICK.map((drum) => {
      const bend = bent.find((each) => each.drum === drum);
      const hits = bend === undefined ? null : fittedHits(bend.hits, cells);

      return {
        drum,
        selected: hits === null ? AS_THE_BEAT : hits + 1,
        rotate: fittedRotate(bend?.rotate ?? 0, cells),
        /** Only a rhythm with some cells silent looks different when moved. */
        moves: hits !== null && hits > 0 && hits < cells,
      };
    }),
  );

  /** The list with `drum` as `bend`, or as the beat has it, still Kick first. */
  function bentWith(drum: Drum, bend: BentDrum | null): readonly BentDrum[] {
    return FROM_KICK.flatMap((each) => {
      const found = each === drum ? bend : bent.find((kept) => kept.drum === each);

      return found ? [found] : [];
    });
  }

  function chooseHits(drum: Drum, index: number): void {
    const rotate = bent.find((each) => each.drum === drum)?.rotate ?? 0;

    onchange(bentWith(drum, index === AS_THE_BEAT ? null : { drum, hits: index - 1, rotate }));
  }

  function chooseRotate(drum: Drum, rotate: number): void {
    const bend = bent.find((each) => each.drum === drum);

    if (bend !== undefined) onchange(bentWith(drum, { ...bend, rotate }));
  }
</script>

<p class="hint">{BEND_HITS_HINT}</p>
<p class="hint">{BEND_ROTATE_HINT}</p>
<div class="box">
  <div class="lines">
    <span class="column" aria-hidden="true">{HITS_LABEL}</span>
    <span class="column" aria-hidden="true">{ROTATE_LABEL}</span>
    {#each lines as line (line.drum)}
      <div class="line" role="group" aria-label={DRUM_NAMES[line.drum]}>
        <span class="name" aria-hidden="true">{DRUM_NAMES[line.drum]}</span>
        <SelectField
          label={HITS_LABEL}
          hideLabel
          options={hitOptions}
          selected={line.selected}
          onchange={(index: number) => {
            chooseHits(line.drum, index);
          }}
        />
        {#if line.moves}
          <SelectField
            label={ROTATE_LABEL}
            hideLabel
            options={rotateOptions}
            selected={line.rotate}
            onchange={(index: number) => {
              chooseRotate(line.drum, index);
            }}
          />
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .box {
    container-type: inline-size;
  }

  /*
   * Names, Hits and Rotate each in a column of their own, Rotate's, as wide as two digits, kept
   * while it is empty.
   */
  .lines {
    --rotate-width: 3.75rem;
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) var(--rotate-width);
    gap: var(--space-xs) var(--space-s);
    align-items: center;
  }

  .line {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }

  .column {
    color: var(--muted);
    font-size: var(--small-text);
  }

  .column:first-child {
    grid-column: 2;
  }

  .name {
    font-size: var(--small-text);
  }

  /* Tighter than a field on its own, so that no choice is cut off on a narrow phone. */
  .lines :global(select) {
    padding-inline: var(--space-s) calc(var(--space-s) + 1em);
  }

  .lines :global(.arrow) {
    right: var(--space-s);
  }

  /*
   * With large text the columns are too narrow for their words. Each name then stands above its
   * fields, which wrap and show their own labels.
   */
  @container (max-width: 17rem) {
    .lines {
      grid-template-columns: minmax(0, 1fr);
    }

    .line {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-xs) var(--space-s);
      align-items: flex-end;
    }

    .name {
      flex-basis: 100%;
    }

    .column {
      display: none;
    }

    .line :global(.field) {
      flex: 1 0 auto;
      max-width: 100%;
    }

    .line :global(label) {
      position: static;
      width: auto;
      height: auto;
      clip-path: none;
    }
  }
</style>
