<script lang="ts">
  import { untrack } from 'svelte';

  import { PITCHED_PARTS, isPitched } from '$core/arrangement';
  import type { PitchedPart, Sequence } from '$core/arrangement';
  import { barNotes, keyboardSpan, pitchSpan, soundingAt } from '$core/readout';
  import type { Midi } from '$core/theory';
  import type { Meter, Position } from '$core/time';

  import KeyRow from './KeyRow.svelte';
  import { whiteKeysBelow } from './keyboard-scroll.js';
  import { spanOf } from './keys.js';
  import type { KeyMark } from './keys.js';
  import { KEYBOARD_TITLE } from './views-copy.js';

  interface Props {
    sequence: Sequence;
    meter: Meter;
    /** The bar whose notes are outlined while stopped. */
    bar: number;
    /** The part whose notes are outlined, and whose lowest it scrolls to; null for none. */
    outlined: PitchedPart | null;
    /** Which parts are on; switching one with keys brings the lowest note back into view. */
    partsOn: Readonly<Record<PitchedPart, boolean>>;
    /** The loop position sounding now; null when stopped. */
    position: Position | null;
    /** Whether the keyboard heads itself; not under a row that already names it. */
    titled?: boolean;
  }

  const {
    sequence: loop,
    meter,
    bar,
    outlined,
    partsOn,
    position,
    titled = true,
  }: Props = $props();
  const id = $props.id();
  /** The drums have no keys here (the drum spec, section 6). */
  const sequence = $derived({
    ...loop,
    events: loop.events.filter((event) => isPitched(event.part)),
  });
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

    if (outlined !== null) {
      for (const pitch of outlinedPitches) byPitch[pitch] = { outline: outlined };
    }

    for (const pitch of litPitches) {
      const parts = PITCHED_PARTS.filter((part) =>
        sounding.some((e) => e.pitch === pitch && e.part === part),
      );

      byPitch[pitch] = { ...byPitch[pitch], lit: parts.join(' ') };
    }

    return byPitch;
  });

  let frame = $state<HTMLDivElement>();
  // Values, not objects, so that a change of a part's setting is not taken for a switch.
  const switched = $derived(PITCHED_PARTS.filter((part) => partsOn[part]).join());
  const hasNotes = $derived(sequence.events.length > 0);
  const low = $derived(range.low);
  /** The lowest key that the scroll position was last set for. */
  let shownLow = untrack(() => range.low);
  /** The white keys scrolled past before the keys last changed. */
  let scrolled = 0;

  const whiteWidth = () => frame?.querySelector('[data-pitch]')?.getBoundingClientRect().width ?? 0;

  // When it appears, when a part is switched and when there are notes again: from the lowest up.
  $effect(() => {
    // With every part off it stays where it is.
    if (switched === '' || !hasNotes) return;

    untrack(() => {
      const pitches = sequence.events.filter((e) => e.part === outlined).map((e) => e.pitch);

      if (!frame || pitches.length === 0) return;

      shownLow = range.low;
      frame.scrollLeft = whiteKeysBelow(range, spanOf(pitches).low) * whiteWidth();
    });
  });

  // Read before the row changes: the browser cuts the position short once keys are gone.
  $effect.pre(() => {
    if (low === shownLow) return;

    untrack(() => {
      const width = whiteWidth();

      scrolled = frame && width > 0 ? frame.scrollLeft / width : 0;
    });
  });

  // Otherwise the same keys stay in view, as the lowest octave comes or goes.
  $effect(() => {
    const now = low;

    untrack(() => {
      if (!frame || now === shownLow) return;

      const span = spanOf([now, shownLow]);
      const moved = whiteKeysBelow(span, span.high) * Math.sign(shownLow - now);

      shownLow = now;
      frame.scrollLeft = (scrolled + moved) * whiteWidth();
    });
  });
</script>

<section aria-labelledby={titled ? id : undefined} aria-label={titled ? undefined : KEYBOARD_TITLE}>
  {#if titled}
    <h2 {id}>{KEYBOARD_TITLE}</h2>
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="frame" tabindex="0" bind:this={frame}>
    <KeyRow {range} {marks} {label} />
  </div>
</section>

<style>
  .frame {
    overflow-x: auto;
  }
</style>
