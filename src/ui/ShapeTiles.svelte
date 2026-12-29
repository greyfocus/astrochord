<!-- The shapes to choose from, each with a drawing of what it makes of the part's sound. -->
<script lang="ts">
  import { NAMED_SHAPES, envelopeOf } from '$core/sound';
  import type { Envelope, Shape } from '$core/sound';

  import EnvelopeGlyph from './EnvelopeGlyph.svelte';
  import { SHAPE_LABEL, SHAPE_NAMES } from './shape-copy.js';

  interface Props {
    shape: Shape;
    own: Envelope;
    onchange: (shape: Shape) => void;
  }

  const { shape, own, onchange }: Props = $props();
  const id = $props.id();

  const CHOICES = [...NAMED_SHAPES, 'custom'] as const;

  type Choice = (typeof CHOICES)[number];

  const chosen = $derived(typeof shape === 'string' ? shape : 'custom');
  /** What each makes of the sound; Custom starts from the shape before it. */
  const drawn = (choice: Choice) => envelopeOf(choice === 'custom' ? shape : choice, own);

  function choose(choice: Choice): void {
    if (choice !== chosen) onchange(choice === 'custom' ? envelopeOf(shape, own) : choice);
  }
</script>

<div class="field">
  <span {id}>{SHAPE_LABEL}</span>
  <div class="tiles" role="group" aria-labelledby={id}>
    {#each CHOICES as choice (choice)}
      <button
        type="button"
        class="choice"
        aria-pressed={choice === chosen}
        onclick={() => {
          choose(choice);
        }}
      >
        <EnvelopeGlyph envelope={drawn(choice)} quiet={choice !== chosen} />
        <span>{SHAPE_NAMES[choice]}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-s);
    color: var(--text);
  }

  button.choice {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 3.5rem;
    padding: var(--space-xs) 0;
    font-size: 0.8rem;
    white-space: nowrap;
  }

  @media (max-width: 22.5rem) {
    .tiles {
      gap: var(--space-xs);
    }

    button.choice {
      font-size: 0.75rem;
    }
  }

  /* Little height: the word is for screen readers only, and the tiles are lower. */
  @media (max-height: 37.5rem) {
    :global(.part-panel) .field > span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    :global(.part-panel) button.choice {
      min-height: 3rem;
    }
  }
</style>
