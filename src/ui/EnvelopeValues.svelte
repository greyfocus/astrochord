<!-- An envelope's four values as buttons, and one slider for the value chosen. -->
<script lang="ts">
  import { ENVELOPE_FIELDS } from '$core/sound';
  import type { Envelope, EnvelopeField } from '$core/sound';

  import { ENVELOPE_HINTS, ENVELOPE_LABELS, envelopeValue, VALUES_LABEL } from './shape-copy.js';
  import { placeOf, SLIDER_END, valueAt } from './shape-scale.js';

  interface Props {
    envelope: Envelope;
    field: EnvelopeField;
    /** What the line of hint says instead, of another control. */
    aside: string | null;
    onchoose: (field: EnvelopeField) => void;
    onchange: (envelope: Envelope) => void;
  }

  const { envelope, field, aside, onchoose, onchange }: Props = $props();
  const id = $props.id();
</script>

<div class="values" role="group" aria-label={VALUES_LABEL}>
  {#each ENVELOPE_FIELDS as each (each)}
    <button
      type="button"
      class="choice"
      aria-pressed={each === field}
      onclick={() => {
        onchoose(each);
      }}
    >
      <span class="name">{ENVELOPE_LABELS[each]}</span>
      <span>{envelopeValue(each, envelope[each])}</span>
    </button>
  {/each}
</div>
<!-- One slider per value: a new one does not carry on another's drag. -->
{#key field}
  <input
    type="range"
    min="0"
    max={SLIDER_END}
    step="1"
    value={placeOf(field, envelope[field])}
    aria-label={ENVELOPE_LABELS[field]}
    aria-valuetext={envelopeValue(field, envelope[field])}
    aria-describedby="{id}-hint"
    oninput={(event) => {
      onchange({ ...envelope, [field]: valueAt(field, Number(event.currentTarget.value)) });
    }}
  />
{/key}
<!-- What describes the slider, seen or not. -->
<p id="{id}-hint" class={aside === null ? 'hint' : 'visually-hidden'}>{ENVELOPE_HINTS[field]}</p>
{#if aside !== null}<p class="hint">{aside}</p>{/if}

<style>
  .values {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-xs);
    color: var(--text);
  }

  button.choice {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--space-xs) 0;
    line-height: 1.1;
    white-space: nowrap;
  }

  .name {
    font-size: 0.8rem;
    color: var(--muted);
  }

  input {
    width: 100%;
  }

  /* The slider has room of its own above its line. */
  .hint {
    margin: calc(-1 * var(--space-m)) 0 0;
  }

  /* On its side a phone has no room for it; screen readers still get it. */
  @media (max-height: 30rem) and (min-width: 37.5rem) {
    :global(.part-panel) .hint {
      display: none;
    }
  }
</style>
