<!--
  How a part's notes start and fade: a named shape, or Custom, which starts from the shape before
  it. The curve shows either; dragging it makes the shape Custom. The room under the curve is the
  same for both, so that nothing moves when one replaces the other.
-->
<script lang="ts">
  import { envelopeOf } from '$core/sound';
  import type { Envelope, EnvelopeField, Shape } from '$core/sound';

  import EnvelopeCurve from './EnvelopeCurve.svelte';
  import EnvelopeValues from './EnvelopeValues.svelte';
  import { SHAPE_HINT } from './shape-copy.js';
  import ShapeTiles from './ShapeTiles.svelte';

  interface Props {
    shape: Shape;
    /** The envelope of the part's sound, which the named shapes adjust. */
    own: Envelope;
    /** What the line of hint says instead of its own words, of another control. */
    aside: string | null;
    onchange: (shape: Shape) => void;
    /** Called as anything here is used, chosen or changed. */
    onuse: () => void;
  }

  const { shape, own, aside, onchange, onuse }: Props = $props();

  const custom = $derived(typeof shape === 'string' ? null : shape);
  /** Which of Custom's values the slider sets. */
  let field = $state<EnvelopeField>('attack');

  function change(next: Shape): void {
    onuse();
    onchange(next);
  }
</script>

<div class="shape">
  <ShapeTiles {shape} {own} onchange={change} />
  <div class="curve">
    <EnvelopeCurve
      envelope={envelopeOf(shape, own)}
      field={custom === null ? null : field}
      ondrag={(envelope: Envelope, about: EnvelopeField) => {
        field = about;
        change(envelope);
      }}
    />
    <div class="below">
      {#if custom === null}
        <p class="hint">{aside ?? SHAPE_HINT}</p>
      {:else}
        <EnvelopeValues
          envelope={custom}
          {field}
          {aside}
          onchoose={(chosen: EnvelopeField) => {
            field = chosen;
            onuse();
          }}
          onchange={change}
        />
      {/if}
    </div>
  </div>
</div>

<style>
  .shape,
  .curve {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
    color: var(--muted);
  }

  /* As tall as the values with their slider and hint. */
  .below {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-height: calc(2 * var(--touch-target) + var(--space-s) + 1rem);
  }

  .below > .hint {
    margin: 0;
  }

  /* A phone on its side: the curve stands beside the rest, in the columns of the whole panel. */
  @media (max-height: 30rem) and (min-width: 37.5rem) {
    :global(.part-panel) .shape {
      display: contents;
    }

    :global(.part-panel) .curve {
      grid-area: 1 / 2 / 3 / 3;
    }

    :global(.part-panel) .below {
      min-height: calc(2 * var(--touch-target) + var(--space-s));
    }
  }
</style>
