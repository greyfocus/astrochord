<script lang="ts">
  import { fittedRotate } from '$core/arpeggio';
  import type { StepCount } from '$core/time';
  import type { ArpPartSettings } from '$state/parts';

  import {
    HITS_HINT,
    HITS_LABEL,
    hitsLabel,
    namedRhythm,
    ROTATE_HINT,
    ROTATE_LABEL,
  } from './part-copy.js';
  import SelectField from './SelectField.svelte';

  interface Props {
    settings: ArpPartSettings;
    steps: StepCount;
    hits: number;
    onchange: (change: Partial<ArpPartSettings>) => void;
  }

  const { settings, steps, hits, onchange }: Props = $props();

  const rotate = $derived(fittedRotate(settings.rotate, steps));
  const thinned = $derived(hits < steps);
  const hitOptions = $derived([
    'All',
    ...Array.from({ length: steps - 1 }, (_, index) => hitsLabel(index + 1, steps)),
  ]);
  const rotateOptions = $derived(Array.from({ length: steps }, (_, index) => String(index)));
  const named = $derived(namedRhythm(hits, steps));

  function chooseHits(index: number): void {
    onchange({ hits: index === 0 ? 'all' : index });
  }

  function chooseRotate(index: number): void {
    onchange({ rotate: index });
  }
</script>

<SelectField
  label={HITS_LABEL}
  options={hitOptions}
  selected={thinned ? hits : 0}
  onchange={chooseHits}
/>
<p class="hint">{HITS_HINT}</p>
{#if thinned}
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
