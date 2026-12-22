<!-- Why the progression works: the preset it matches, then each chord and the move into it. -->
<script lang="ts">
  import type { Move } from '$core/harmony';

  import { chordLabel } from './chord-label.js';
  import type { Explained } from './explained.js';
  import { BACK_TO_START, GROUP_NAMES, reasonOf } from './explorer-copy.js';
  import { FUNCTION_TEXT } from './function-copy.js';
  import { presetLine } from './preset-copy.js';

  const { key, chords, explanation, preset }: Explained = $props();
</script>

{#snippet moveText(move: Move)}
  {#if move.group !== null}<p class="group">{GROUP_NAMES[move.group]}</p>{/if}
  <p class="hint">{reasonOf(key, move)}</p>
{/snippet}

{#if preset !== null}<p>{presetLine(preset)}</p>{/if}
<ol>
  {#each chords as chord, index (index)}
    {@const move = explanation.into[index] ?? null}
    <li>
      <p>
        <strong>{chordLabel(chord)}</strong>
        {FUNCTION_TEXT[chord.harmonicFunction]}
      </p>
      {#if move !== null}{@render moveText(move)}{/if}
    </li>
  {/each}
</ol>
{#if explanation.back !== null}
  <p><strong>{BACK_TO_START}</strong></p>
  {@render moveText(explanation.back)}
{/if}

<style>
  p {
    margin: 0;
  }

  .group {
    font-weight: bold;
  }

  ol {
    margin: 0;
    padding-left: 1.25em;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }
</style>
