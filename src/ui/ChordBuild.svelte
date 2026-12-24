<script lang="ts">
  import type { Chord } from '$core/harmony';
  import { chordTones } from '$core/theory';
  import type { Midi } from '$core/theory';
  import type { VoicedNote } from '$core/voicing';

  import ChordKeyboard from './ChordKeyboard.svelte';
  import { QUALITY_TEXT, toneLine } from './explorer-copy.js';
  import { pitchLabel } from './keys.js';
  import type { KeyMark } from './keys.js';

  interface Props {
    chord: Chord;
    /** The chord in close position, as the tap preview voices it. */
    voicing: readonly VoicedNote[];
  }

  const { chord, voicing }: Props = $props();
  const pitches = $derived(voicing.map((note) => note.pitch));
  const marks = $derived.by(() => {
    const outlined: Partial<Record<Midi, KeyMark>> = {};

    for (const pitch of pitches) outlined[pitch] = { outline: 'chords' };

    return outlined;
  });
  const label = $derived(`Notes: ${voicing.map(pitchLabel).join(', ')}`);
</script>

<p>{QUALITY_TEXT[chord.quality]}</p>
<ul>
  {#each chordTones(chord) as tone (tone.interval)}
    <li>{toneLine(tone)}</li>
  {/each}
</ul>
<ChordKeyboard {pitches} {marks} {label} />

<style>
  p {
    margin: 0;
  }

  ul {
    margin: 0;
    padding-left: var(--space-m);
  }
</style>
