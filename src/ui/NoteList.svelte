<script lang="ts">
  import type { Part, Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { barNotes } from '$core/readout';
  import { displayName } from '$core/theory';
  import type { Meter } from '$core/time';

  import { chordLabel } from './chord-label.js';
  import { BASS_LINE_LABEL, NOTES_HINT, NOTES_TITLE } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    chords: readonly Chord[];
    meter: Meter;
    /** The index of the chord sounding now, or null. */
    current: number | null;
    /** The part whose notes follow each chord's name; null when only the Bass line does. */
    part: Part | null;
    /** Whether each chord also gets a line of its bass notes. */
    bass?: boolean;
    /** Whether the bass walks, which is listed as it is played, repeats included. */
    walking: boolean;
    /** Whether the list heads itself; not under a row that already names it. */
    titled?: boolean;
  }

  const {
    sequence,
    chords,
    meter,
    current,
    part,
    bass = false,
    walking,
    titled = true,
  }: Props = $props();

  /** A part's notes as text, bar by bar. */
  function listed(of: Part): readonly string[] {
    const order = of === 'bass' && walking ? 'as-played' : 'lowest-first';

    return barNotes(sequence, of, meter, order).map((bar) =>
      bar.map((n) => displayName(n.name)).join(' '),
    );
  }

  const notes = $derived(part === null ? null : listed(part));
  const bassNotes = $derived(bass ? listed('bass') : null);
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
        <div>{chordLabel(chord)}{notes === null ? '' : `: ${notes[index] ?? ''}`}</div>
        {#if bassNotes !== null}
          <div>{BASS_LINE_LABEL}: {bassNotes[index] ?? ''}</div>
        {/if}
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
