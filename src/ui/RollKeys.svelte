<!-- The keyboard down the roll's left side: a key for each row, the highest at the top. -->
<script lang="ts">
  import { displayName } from '$core/theory';
  import type { Midi, MidiRange, PitchName } from '$core/theory';

  import { keyShapes } from './keys.js';

  interface Props {
    rows: MidiRange;
    /** The names of the keys the part plays. */
    names: ReadonlyMap<Midi, PitchName>;
    rowHeight: number;
  }

  const { rows, names, rowHeight }: Props = $props();

  const keys = $derived([...keyShapes(rows)].reverse());
</script>

<div class="keys">
  {#each keys as key (key.pitch)}
    {@const name = names.get(key.pitch)}
    <!-- A key the part does not play is named only if it is a C, to find one's way by. -->
    {@const label = name === undefined ? key.label : displayName(name)}
    <div
      class="key"
      class:black={key.black}
      class:used={name !== undefined}
      data-pitch={key.pitch}
      style:height="{rowHeight}px"
    >
      {#if label}<span class="label">{label}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .keys {
    min-width: 3rem;
  }

  .key {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-inline: var(--space-xs);
    border-bottom: 1px solid var(--key-edge);
    background: var(--white-key);
    color: var(--ink);
    line-height: var(--name-line);
    white-space: nowrap;
  }

  .black {
    background: var(--ink);
    color: var(--text);
  }

  .used {
    font-weight: bold;
  }
</style>
