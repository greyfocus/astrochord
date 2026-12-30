<!-- Export: the page to print of the working loop, opened beside the app (ADR 0033). -->
<script lang="ts">
  import { PARTS } from '$core/arrangement';
  import { addressOf } from '$state/address';

  import { NO_DRUM_NOTE } from './drum-copy.js';
  import { ADD_CHORD_FIRST } from './loops-copy.js';
  import type { LoopShelf } from './loop-shelf.svelte.js';
  import { EVERY_PART_OFF, OPEN_PAGE_LABEL, PAGE_HINT, PAGE_TO_PRINT } from './print-copy.js';

  interface Props {
    shelf: LoopShelf;
    /** Whether any part has notes in the loop, which the shelf does not know. */
    sounding: boolean;
  }

  const { shelf, sounding }: Props = $props();

  const loop = $derived(shelf.working);

  /** Why there is no page to open; null when there is one. */
  const reason = $derived.by(() => {
    if (loop.progression.length === 0) return ADD_CHORD_FIRST;

    if (!PARTS.some((part) => loop.parts[part].on)) return EVERY_PART_OFF;

    // Only drums with every drum silenced are left on.
    return sounding ? null : NO_DRUM_NOTE;
  });
</script>

<div class="export">
  <h3>{PAGE_TO_PRINT}</h3>
  <p class="hint">{PAGE_HINT}</p>
  {#if reason === null}
    <!-- A link, so that no browser takes the new tab for a pop-up. -->
    <a href="./print.html#{addressOf(shelf.name, loop)}" target="_blank" rel="noopener">
      {OPEN_PAGE_LABEL}
    </a>
  {:else}
    <button type="button" class="choice" disabled>{OPEN_PAGE_LABEL}</button>
    <p class="hint">{reason}</p>
  {/if}
</div>

<style>
  .export {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
  }

  h3,
  p {
    margin: 0;
  }

  h3 {
    font-size: var(--body-text);
  }

  a {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    min-width: var(--touch-target);
    min-height: var(--touch-target);
    padding: var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    text-decoration: none;
  }
</style>
