<!-- A row that shows or hides what is under it in place. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    /** Said after the arrow: what is set differently inside, or what goes on there. */
    summary?: string;
    open: boolean;
    ontoggle: () => void;
    children: Snippet;
  }

  const { label, summary = '', open, ontoggle, children }: Props = $props();
</script>

<div class="more">
  <button type="button" class="choice" aria-expanded={open} onclick={ontoggle}>
    <!-- On one line of source: a space between these would be doubled. -->
    {label} <span class="arrow" class:open aria-hidden="true">▸</span>{summary}
  </button>
  {#if open}
    {@render children()}
  {/if}
</div>

<style>
  .more {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  button {
    align-self: flex-start;
  }

  .arrow {
    display: inline-block;
  }

  .arrow.open {
    transform: rotate(90deg);
  }
</style>
