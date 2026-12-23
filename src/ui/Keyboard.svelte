<script lang="ts">
  import { PARTS } from '$core/arrangement';
  import type { Part, Sequence } from '$core/arrangement';
  import { barNotes, keyboardSpan, pitchSpan, soundingAt } from '$core/readout';
  import type { Midi } from '$core/theory';
  import type { Meter, Position } from '$core/time';

  import KeyRow from './KeyRow.svelte';
  import type { KeyMark } from './keys.js';
  import { KEYBOARD_TITLE } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    meter: Meter;
    /** The bar whose notes are outlined while stopped. */
    bar: number;
    /** The part whose notes are outlined; null outlines none. */
    outlined: Part | null;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** Whether the keyboard heads itself; not under a row that already names it. */
    titled?: boolean;
  }

  const { sequence, meter, bar, outlined, position, titled = true }: Props = $props();
  const id = $props.id();
  const range = $derived(keyboardSpan(pitchSpan(sequence)));
  const stopped = $derived(position === null);
  const sounding = $derived(position === null ? [] : soundingAt(sequence, position));
  /** The pitches sounding now, once each. */
  const litPitches = $derived(
    sounding.map((e) => e.pitch).filter((pitch, i, all) => all.indexOf(pitch) === i),
  );
  const litCount = $derived(litPitches.length);
  const outlinedPitches = $derived(
    stopped && outlined !== null
      ? (barNotes(sequence, outlined, meter)[bar] ?? []).map((n) => n.pitch)
      : [],
  );
  const label = $derived(
    stopped
      ? 'Keyboard'
      : `Keyboard, ${String(litCount)} ${litCount === 1 ? 'note' : 'notes'} sounding`,
  );
  /** Marks for the marked pitches only: KeyRow leaves a pitch without an entry unmarked. */
  const marks = $derived.by(() => {
    const byPitch: Partial<Record<Midi, KeyMark>> = {};

    for (const pitch of outlinedPitches) byPitch[pitch] = { outline: true };

    for (const pitch of litPitches) {
      const parts = PARTS.filter((part) =>
        sounding.some((e) => e.pitch === pitch && e.part === part),
      );

      byPitch[pitch] = { ...byPitch[pitch], lit: parts.join(' ') };
    }

    return byPitch;
  });
</script>

<section aria-labelledby={titled ? id : undefined} aria-label={titled ? undefined : KEYBOARD_TITLE}>
  {#if titled}
    <h2 {id}>{KEYBOARD_TITLE}</h2>
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="frame" tabindex="0">
    <KeyRow {range} {marks} {label} />
  </div>
</section>

<style>
  .frame {
    overflow-x: auto;
  }
</style>
