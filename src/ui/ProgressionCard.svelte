<script lang="ts">
  import { CLEAR_LABEL, PROGRESSION_EMPTY } from './card-copy.js';
  import type { Explained } from './explained.js';
  import ExplanationList from './ExplanationList.svelte';

  interface Props extends Explained {
    onclear: () => void;
  }

  const { onclear, ...explained }: Props = $props();
</script>

{#if explained.chords.length === 0}
  <p class="hint">{PROGRESSION_EMPTY}</p>
{:else}
  <ExplanationList {...explained} />
  <button type="button" class="choice" onclick={onclear}>{CLEAR_LABEL}</button>
{/if}

<style>
  button {
    align-self: flex-start;
  }
</style>
