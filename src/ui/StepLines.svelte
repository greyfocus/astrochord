<!--
  The line under a step grid, for what its squares cannot say. The lines of all the bars lie in one
  place with only the shown one visible, so the room is that of the longest and nothing below moves
  as the loop plays. It is not a live region, which would speak at every bar.
-->
<script lang="ts">
  interface Props {
    /** One for each bar of the loop; null where a bar has none. */
    lines: readonly (string | null)[];
    /** The bar shown, counted from 0. */
    bar: number;
  }

  const { lines, bar }: Props = $props();
</script>

<div class="step-lines hint">
  {#each lines as line, index (index)}
    <span class:shown={index === bar}>{line}</span>
  {/each}
</div>

<style>
  .step-lines {
    display: grid;
    min-height: 1lh;
    overflow-wrap: anywhere;
  }

  span {
    grid-area: 1 / 1;
    visibility: hidden;
  }

  .shown {
    visibility: visible;
  }
</style>
