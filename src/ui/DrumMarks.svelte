<!--
  A lane's drum hits: one mark for each on its drum's row, a soft one smaller and all but a loud
  one paler. The marks of each strength are one path.
-->
<svelte:options namespace="svg" />

<script lang="ts">
  import type { NoteEvent } from '$core/arrangement';
  import { strengthOf } from '$core/drums';
  import type { Strength } from '$core/drums';
  import type { Midi } from '$core/theory';

  interface Props {
    events: readonly NoteEvent[];
    /** The drums' keys from the top. */
    rows: readonly Midi[];
    /** How wide a hit is drawn, in steps. */
    widthOf: (event: NoteEvent) => number;
  }

  const { events, rows, widthOf }: Props = $props();

  const STRENGTHS: readonly Strength[] = ['loud', 'normal', 'soft'];
  /** How much of its row a mark fills, so that the rows stay apart however low they are. */
  const HIT_SHARE = 0.75;
  const SOFT_HIT_SHARE = 0.4;

  /** A hit's box, centred on its row, as a part of a path. */
  function boxOf(event: NoteEvent, strength: Strength): string {
    const height = strength === 'soft' ? SOFT_HIT_SHARE : HIT_SHARE;
    const y = rows.indexOf(event.pitch) + (1 - height) / 2;
    const width = widthOf(event);

    return `M${String(event.start)} ${String(y)}h${String(width)}v${String(height)}h${String(-width)}z`;
  }

  // A strength no hit has gets no path.
  const paths = $derived(
    STRENGTHS.map((strength) => ({
      strength,
      d: events
        .filter((event) => strengthOf(event.velocity) === strength)
        .map((event) => boxOf(event, strength))
        .join(''),
    })).filter(({ d }) => d !== ''),
  );
</script>

<!--
  One path for each strength, not a mark for each hit: sixteen bars have some hundreds of hits, and
  that many elements made each edit of the drums slow on a slow phone.
-->
{#each paths as { strength, d } (strength)}
  <path data-part="drums" data-strength={strength} {d} />
{/each}

<style>
  path {
    fill: var(--part);
  }

  [data-strength='normal'],
  [data-strength='soft'] {
    opacity: 0.6;
  }
</style>
