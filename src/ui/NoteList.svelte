<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { barNotes } from '$core/readout';
  import { displayName } from '$core/theory';
  import type { Meter } from '$core/time';

  import { chordLabel } from './chord-label.js';
  import { NOTES_HINT, NOTES_TITLE } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    chords: readonly Chord[];
    meter: Meter;
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The part whose notes are listed. */
    part: Part;
    /** Whether the list heads itself; not under a row that already names it. */
    titled?: boolean;
  }

  const { sequence, chords, meter, current, part, titled = true }: Props = $props();
  const bars = $derived(barNotes(sequence, part, meter));
  const id = $props.id();
</script>

<section
  aria-labelledby={titled ? id : undefined}
  aria-label={titled ? undefined : NOTES_TITLE}
  class="notes"
>
  {#if titled}
    <h2 {id}>{NOTES_TITLE}</h2>
  {/if}
  <p class="hint">{NOTES_HINT}</p>
  <ol>
    {#each chords as chord, index (index)}
      <li aria-current={current === index ? 'true' : undefined}>
        {chordLabel(chord)}: {(bars[index] ?? []).map((n) => displayName(n.name)).join(' ')}
      </li>
    {/each}
  </ol>
</section>

<style>
  ol {
    margin: var(--space-s) 0 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding: var(--space-xs) var(--space-s);
    border-left: var(--function-border) solid transparent;
  }

  li[aria-current='true'] {
    border-left-color: var(--accent);
    background: var(--accent-bg);
  }
</style>
