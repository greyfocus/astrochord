<!--
  The notes of the large roll in words, a line for each bar, which stand for its drawing. A swung
  part's are counted without swing, after words that name it.
-->
<script lang="ts">
  import type { Sequence } from '$core/arrangement';
  import type { Chord } from '$core/harmony';
  import { NO_SWING } from '$core/swing';
  import type { Swing } from '$core/swing';
  import type { Meter, StepCount } from '$core/time';

  import { barTexts } from './roll-copy.js';
  import { listSwingLine } from './swing-copy.js';

  interface Props {
    /** The part's own notes. */
    sequence: Sequence;
    chords: readonly Chord[];
    meter: Meter;
    /** How many cells a bar is shown in. */
    cells: StepCount;
    /** The part's own swing: Off where it moves none of its notes. */
    swing: Swing;
  }

  const { sequence, chords, meter, cells, swing }: Props = $props();
</script>

{#if swing !== NO_SWING}
  <li>{listSwingLine(swing)}</li>
{/if}
{#each barTexts(sequence, chords, meter, cells) as text (text)}
  <li>{text}</li>
{/each}
