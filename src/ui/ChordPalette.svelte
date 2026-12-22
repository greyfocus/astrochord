<script lang="ts">
  import { parallelScale } from '$core/harmony';
  import type { Chord } from '$core/harmony';
  import { CHORD_KINDS } from '$core/theory';
  import type { ChordKind, ScaleName } from '$core/theory';

  import { chordLabel } from './chord-label.js';

  interface Props {
    diatonic: readonly Chord[];
    borrowed: readonly Chord[];
    scale: ScaleName;
    chordKind: ChordKind;
    disabled: boolean;
    onpick: (chord: Chord) => void;
    onkind: (kind: ChordKind) => void;
  }

  const { diatonic, borrowed, scale, chordKind, disabled, onpick, onkind }: Props = $props();
  const KIND_LABELS: Readonly<Record<ChordKind, string>> = {
    triad: 'Triads',
    seventh: 'Sevenths',
  };
  const parallel = $derived(
    parallelScale(scale) === 'minor'
      ? 'parallel minor key, the minor key on the same home note'
      : 'parallel major key, the major key on the same home note',
  );
</script>

<section id="chord-buttons" aria-labelledby="palette-hint">
  <div class="kinds" role="group" aria-label="Chords">
    {#each CHORD_KINDS as kind (kind)}
      <button
        type="button"
        aria-pressed={chordKind === kind}
        onclick={() => {
          onkind(kind);
        }}
      >
        {KIND_LABELS[kind]}
      </button>
    {/each}
  </div>
  <p class="hint">
    Triads are three-note chords; seventh chords add a fourth note for a richer, jazzier sound.
  </p>
  <p class="hint">
    Roman numerals count the chord's step in the key: I is home; capitals are major, small letters
    minor, ° diminished, ø half-diminished; ♭ or ♯ means a half step lower or higher than in the
    major scale.
  </p>
  {@render row(diatonic)}
  <p class="hint" id="palette-hint">Tap a chord to hear it and add it to your progression.</p>
  {#if borrowed.length > 0}
    <h2>Borrowed chords</h2>
    {@render row(borrowed)}
    <p class="hint">Borrowed: taken from the {parallel}, for a change of colour.</p>
  {/if}
</section>

{#snippet row(chords: readonly Chord[])}
  <div class="buttons">
    {#each chords as chord (chord.degree)}
      <button
        type="button"
        class="chord"
        {disabled}
        data-function={chord.harmonicFunction}
        data-borrowed={chord.ref.borrowed ? '' : undefined}
        onclick={() => {
          onpick(chord);
        }}
      >
        {chordLabel(chord)}
      </button>
    {/each}
  </div>
{/snippet}

<style>
  h2 {
    margin: var(--space-m) 0 var(--space-s);
  }

  .kinds,
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  button {
    min-width: var(--touch-target);
    min-height: var(--touch-target);
    padding: var(--space-s) 0.9rem;
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    font: inherit;
  }

  button[aria-pressed='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  button:disabled {
    opacity: var(--disabled-opacity);
  }

  button[data-function] {
    border-left: var(--function-border) solid var(--function);
  }

  button[data-borrowed] {
    border-style: dashed;
  }
</style>
