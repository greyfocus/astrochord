<!--
  How a part's notes start and fade: a named shape, or Custom, which starts from the shape before
  it and shows a slider for each of its values.
-->
<script lang="ts">
  import { ENVELOPE_FIELDS, NAMED_SHAPES, envelopeOf } from '$core/sound';
  import type { Envelope, Shape } from '$core/sound';

  import EnvelopeSlider from './EnvelopeSlider.svelte';
  import { SHAPE_HINT, SHAPE_LABEL, SHAPE_NAMES } from './shape-copy.js';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    shape: Shape;
    /** The envelope of the part's sound, which the named shapes adjust. */
    own: Envelope;
    onchange: (shape: Shape) => void;
  }

  const { shape, own, onchange }: Props = $props();

  const CHOICES = [...NAMED_SHAPES, 'custom'] as const;
  const custom = $derived(typeof shape === 'string' ? null : shape);
  const chosen = $derived(typeof shape === 'string' ? shape : 'custom');

  function choose(index: number): void {
    const choice = CHOICES[index];

    if (choice === undefined || choice === chosen) return;

    onchange(choice === 'custom' ? envelopeOf(shape, own) : choice);
  }
</script>

<ToggleGroup
  label={SHAPE_LABEL}
  options={CHOICES.map((choice) => SHAPE_NAMES[choice])}
  selected={CHOICES.indexOf(chosen)}
  onchange={choose}
/>
<p class="hint">{SHAPE_HINT}</p>
{#if custom !== null}
  {#each ENVELOPE_FIELDS as field (field)}
    <EnvelopeSlider
      {field}
      value={custom[field]}
      onchange={(value: number) => {
        onchange({ ...custom, [field]: value });
      }}
    />
  {/each}
{/if}
