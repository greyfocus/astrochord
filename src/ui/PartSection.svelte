<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    summary: string;
    children: Snippet;
  }

  const { summary, children }: Props = $props();
</script>

<details>
  <summary>{summary}</summary>
  <div class="body">{@render children()}</div>
</details>

<style>
  details {
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  summary {
    display: flex;
    align-items: center;
    min-height: var(--touch-target);
    padding: 0 var(--space-m);
    cursor: pointer;
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    padding: var(--space-s) var(--space-m) var(--space-m);
  }
</style>
