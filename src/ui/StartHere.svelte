<!-- What stands where the tiles go while there is no chord: ways to start. -->
<script lang="ts">
  import { NEW_IDEA_LABEL } from './idea-copy.js';
  import { START_IDEA_KEY, TRY_PRESET_KEY } from './reveal.svelte.js';
  import { START_HERE, TRY_PRESET_LABEL } from './stage-copy.js';

  interface Props {
    /** Whether a part's panel covers it. */
    inert: boolean;
    /** Whether the presets are open. */
    choosingPreset: boolean;
    onpreset: (opener: HTMLElement) => void;
    onidea: () => void;
  }

  const { inert, choosingPreset, onpreset, onidea }: Props = $props();
</script>

<div class="start" {inert}>
  <p>{START_HERE}</p>
  <button type="button" class="choice" data-focus-key={START_IDEA_KEY} onclick={onidea}>
    {NEW_IDEA_LABEL}
  </button>
  <button
    type="button"
    class="choice opens"
    data-focus-key={TRY_PRESET_KEY}
    aria-expanded={choosingPreset}
    onclick={(event) => {
      onpreset(event.currentTarget);
    }}
  >
    {TRY_PRESET_LABEL}
  </button>
</div>

<style>
  .start {
    grid-column: 1 / -1;
    /* Its text never widens the columns. */
    contain: inline-size;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    align-content: center;
    justify-content: center;
    gap: var(--stage-gap, var(--space-s));
    box-sizing: border-box;
    /* As tall as the tiles and the message line that take its place, so nothing below moves. */
    min-height: calc(var(--tile-height) + var(--stage-gap, var(--space-s)) + var(--touch-target));
    padding: var(--space-xs) var(--space-s);
    border: var(--marker-width) dashed var(--border);
    border-radius: var(--radius);
  }

  p {
    width: 100%;
    margin: 0;
    text-align: center;
  }

  :global(main.short) .start {
    min-height: 0;
    padding: 0;
    border: 0;
  }

  :global(main.short) p {
    width: auto;
  }
</style>
