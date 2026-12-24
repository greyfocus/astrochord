<script lang="ts">
  import { euclid, fittedRotate } from '$core/arpeggio';
  import { beatLength, stepsPerBar } from '$core/time';
  import type { Meter, StepCount } from '$core/time';
  import type { ArpPartSettings } from '$state/parts';

  import {
    HITS_HINT,
    HITS_LABEL,
    hitsLabel,
    namedRhythm,
    patternLabel,
    PATTERN_PLAYS,
    PATTERN_SILENT,
    RHYTHM_HEADING,
    ROTATE_HINT,
    ROTATE_LABEL,
  } from './part-copy.js';
  import SelectField from './SelectField.svelte';

  interface Props {
    settings: ArpPartSettings;
    meter: Meter;
    steps: StepCount;
    hits: number;
    onchange: (change: Partial<ArpPartSettings>) => void;
  }

  const { settings, meter, steps, hits, onchange }: Props = $props();

  const rotate = $derived(fittedRotate(settings.rotate, steps));
  const thinned = $derived(hits < steps);
  const hitOptions = $derived([
    'All',
    ...Array.from({ length: steps - 1 }, (_, index) => hitsLabel(index + 1, steps)),
  ]);
  const rotateOptions = $derived(Array.from({ length: steps }, (_, index) => String(index)));
  const pattern = $derived(euclid(hits, steps, rotate));
  const played = $derived(pattern.flatMap((plays, at) => (plays ? [at] : [])));
  const named = $derived(namedRhythm(hits, steps));
  const beatCount = $derived(stepsPerBar(meter) / beatLength(meter));
  /** The marks that stay on one row: a beat's, or all where the beats do not share the steps. */
  const groupSize = $derived(Number.isInteger(steps / beatCount) ? steps / beatCount : steps);
  const groups = $derived(
    Array.from({ length: steps / groupSize }, (_, group) =>
      pattern.slice(group * groupSize, (group + 1) * groupSize),
    ),
  );

  function chooseHits(index: number): void {
    onchange({ hits: index === 0 ? 'all' : index });
  }

  function chooseRotate(index: number): void {
    onchange({ rotate: index });
  }
</script>

<fieldset class="rhythm">
  <legend>{RHYTHM_HEADING}</legend>
  <p class="hint">{HITS_HINT}</p>
  <SelectField
    label={HITS_LABEL}
    options={hitOptions}
    selected={thinned ? hits : 0}
    onchange={chooseHits}
  />
  {#if thinned}
    <div
      class="pattern"
      role="img"
      aria-label={patternLabel(played, steps)}
      style:--group-size={groupSize}
      style:--group-count={groups.length}
      style:--short-row={groups.length % 2 === 0 ? '50%' : '100%'}
    >
      {#each groups as group, index (index)}
        <span class="beat">
          {#each group as plays, at (at)}
            <span class:plays>{plays ? PATTERN_PLAYS : PATTERN_SILENT}</span>
          {/each}
        </span>
      {/each}
    </div>
    {#if named !== undefined}
      <p class="hint">{named}</p>
    {/if}
    <SelectField
      label={ROTATE_LABEL}
      options={rotateOptions}
      selected={rotate}
      onchange={chooseRotate}
    />
    <p class="hint">{ROTATE_HINT}</p>
  {/if}
</fieldset>

<style>
  .rhythm {
    min-width: 0;
    margin: 0;
    border: 0;
    padding: 0;
  }

  legend {
    margin: var(--space-s) 0 0;
    padding: 0;
    font-size: var(--body-text);
    font-weight: bold;
  }

  /*
   * All beats on one row, or half an even number of them, or one, as in the step grid: a mark needs
   * 1em, and when the bar does not fit, the large factor makes a column at least --short-row wide.
   */
  .pattern {
    --group-least: calc(var(--group-size) * 1em);
    --all-least: calc(var(--group-count) * var(--group-least));

    display: grid;
    grid-template-columns: repeat(
      auto-fit,
      minmax(
        min(100%, max(var(--group-least), min(var(--short-row), (var(--all-least) - 100%) * 9999))),
        1fr
      )
    );
    text-align: center;
    color: var(--muted);
  }

  .beat {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
  }

  .plays {
    color: var(--arp-part);
  }
</style>
