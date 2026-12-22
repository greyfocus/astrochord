<script lang="ts">
  import type { Explained } from './explained.js';
  import ExplanationList from './ExplanationList.svelte';
  import { EXPLAIN_SUMMARY } from './explorer-copy.js';
  import PartSection from './PartSection.svelte';

  const props: Explained = $props();
</script>

{#if props.chords.length > 0}
  <PartSection summary={EXPLAIN_SUMMARY}>
    <ExplanationList {...props} />
  </PartSection>
{/if}
