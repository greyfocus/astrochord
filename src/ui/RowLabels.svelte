<!-- Where the keyboard stands, the drums' rows: each with its drum's name and key. -->
<script lang="ts">
  import type { Midi } from '$core/theory';

  import { drumRowNames } from './drum-copy.js';

  interface Props {
    /** The keys of the drums that play, from the top. */
    rows: readonly Midi[];
    rowHeight: number;
  }

  const { rows, rowHeight }: Props = $props();

  const labels = $derived(drumRowNames(rows));
</script>

<div class="labels">
  {#each labels as label (label.pitch)}
    <div class="key" data-pitch={label.pitch} style:height={`${String(rowHeight)}px`}>
      <span>{label.name}</span>
      <span class="pitch">{label.key}</span>
    </div>
  {/each}
</div>

<style>
  .key {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s);
    padding-inline: var(--space-xs);
    /* As the rows beside them are parted. */
    border-bottom: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
    background: var(--surface);
    line-height: var(--name-line);
    white-space: nowrap;
  }

  .pitch {
    color: var(--muted);
  }
</style>
