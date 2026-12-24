<script lang="ts">
  import type { Midi, MidiRange } from '$core/theory';

  import { keyShapes } from './keys.js';
  import type { KeyMark } from './keys.js';

  interface Props {
    range: MidiRange;
    /** The marks by pitch; a pitch without an entry is unmarked. */
    marks: Readonly<Partial<Record<Midi, KeyMark>>>;
    /** The accessible name of the group of keys. */
    label: string;
  }

  const { range, marks, label }: Props = $props();
  const keys = $derived(keyShapes(range));
  const whiteCount = $derived(keys.filter((k) => !k.black).length);
</script>

<div class="keys" role="group" aria-label={label} style:--white-count={whiteCount}>
  {#each keys as key (key.pitch)}
    <div
      class="key"
      class:black={key.black}
      data-pitch={key.pitch}
      data-lit={marks[key.pitch]?.lit}
      data-pair={marks[key.pitch]?.pair}
      data-outline={marks[key.pitch]?.outline}
      style:--before={key.whiteBefore}
    >
      {key.label}
    </div>
  {/each}
</div>

<style>
  .keys {
    position: relative;
    display: flex;
    min-width: calc(var(--white-count) * var(--min-key-width));
    height: var(--key-height);
  }

  .key {
    --lit-chords: var(--chord-part);
    --lit-arp: var(--arp-part);
    --lit-bass: var(--bass-part);
    --mark: var(--chord-part);

    box-sizing: border-box;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    color: var(--ink);
    font-size: var(--key-label-size);
    white-space: nowrap;
  }

  .key:not(.black) {
    --lit-chords: color-mix(in srgb, var(--chord-part) 70%, var(--shade));
    --lit-arp: color-mix(in srgb, var(--arp-part) 70%, var(--shade));
    /* Lime is light: it takes more shade than the others to stand out from a white key. */
    --lit-bass: color-mix(in srgb, var(--bass-part) 60%, var(--shade));
    --mark: var(--lit-chords);

    flex: 1 1 0;
    min-width: 0;
    border: 1px solid var(--key-edge);
    border-radius: 0 0 var(--space-xs) var(--space-xs);
    background: var(--white-key);
  }

  .black {
    position: absolute;
    top: 0;
    left: calc(var(--before) / var(--white-count) * 100%);
    z-index: 1;
    width: calc(60% / var(--white-count));
    height: 60%;
    transform: translateX(-50%);
    border-radius: 0 0 var(--space-xs) var(--space-xs);
    background: var(--ink);
  }

  .key[data-outline],
  .key[data-pair='stay'],
  .key[data-pair='leave'] {
    outline: var(--marker-width) solid var(--mark);
    outline-offset: -3px;
  }

  /* An outline has the colour its part lights the key in; --mark starts as the chords'. */
  .key[data-outline='arp'] {
    --mark: var(--lit-arp);
  }

  .key[data-outline='bass'] {
    --mark: var(--lit-bass);
  }

  .key[data-pair='arrive'] {
    background: var(--pair-arrive);
  }

  /* The ring contrasts with the key under it: dark on a white key, light on a black one. */
  .key[data-pair='stay'] {
    --mark: var(--ink);

    background: var(--pair-stay);
  }

  .black[data-pair='stay'] {
    --mark: var(--white-key);
  }

  .key[data-pair='leave'] {
    --mark: var(--pair-leave);
  }

  .key[data-lit~='chords'] {
    background: var(--lit-chords);
  }

  .key[data-lit~='arp'] {
    background: var(--lit-arp);
  }

  .key[data-lit~='bass'] {
    background: var(--lit-bass);
  }

  /* A key several parts play at once: an upright band for each, in the order of the lanes. */
  .key[data-lit='chords arp'] {
    background: linear-gradient(90deg, var(--lit-chords) 50%, var(--lit-arp) 50%);
  }

  .key[data-lit='chords bass'] {
    background: linear-gradient(90deg, var(--lit-chords) 50%, var(--lit-bass) 50%);
  }

  .key[data-lit='arp bass'] {
    background: linear-gradient(90deg, var(--lit-arp) 50%, var(--lit-bass) 50%);
  }

  .key[data-lit='chords arp bass'] {
    background: linear-gradient(
      90deg,
      var(--lit-chords) calc(100% / 3),
      var(--lit-arp) calc(100% / 3) calc(200% / 3),
      var(--lit-bass) calc(200% / 3)
    );
  }
</style>
