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
        <strong>{chordLabel(chord)}</strong> <span>{FUNCTION_TEXT[chord.harmonicFunction]}</span>
      </p>
      {#if move !== null}{@render moveText(move)}{/if}
    </li>
  {/each}
</ol>
{#if explanation.back !== null}
  <div class="back">
    <p><strong>{BACK_TO_START}</strong></p>
    {@render moveText(explanation.back)}
  </div>
{/if}

<style>
  p {
    margin: 0;
  }

  span,
  .group {
    font-size: var(--small-text);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
  }

  /* A line over each move, so that the chords read as steps. */
  li,
  .back {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }

  /* The first step too, when the preset's own line stands over it. */
  p + ol,
  li + li,
  .back {
    margin-top: var(--space-xs);
    padding-top: var(--space-m);
    border-top: var(--control-border);
  }
</style>
