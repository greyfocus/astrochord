<!--
  The chords of the key under a heading with the function legend, and the borrowed ones: behind a
  row on compact screens, shown under the parallel key's name on wide ones.
-->
<script lang="ts">
  import type { Chord, HarmonicFunction, Key } from '$core/harmony';
  import { CHORD_KINDS } from '$core/theory';
  import type { ChordKind } from '$core/theory';

  import { chordLabel } from './chord-label.js';
  import { FUNCTION_NAMES, FUNCTION_ORDER, FUNCTION_TEXT } from './function-copy.js';
  import MoreRow from './MoreRow.svelte';
  import { ROLL_PROGRESSION_HINT } from './preset-copy.js';
  import {
    ABOUT_CHORDS_LABEL,
    ADD_HINT,
    BORROWED_LABEL,
    borrowedFrom,
    borrowedHint,
    chordsIn,
    FULL_HINT,
    KIND_LABELS,
    KINDS_HINT,
    KINDS_LABEL,
    NUMERALS_HINT,
  } from './stage-copy.js';

  interface Props {
    key: Key;
    diatonic: readonly Chord[];
    borrowed: readonly Chord[];
    chordKind: ChordKind;
    /** Whether a tap only plays the chord. */
    full: boolean;
    wide: boolean;
    onpick: (chord: Chord) => void;
    onkind: (kind: ChordKind) => void;
  }

  const { key, diatonic, borrowed, chordKind, full, wide, onpick, onkind }: Props = $props();

  let explained = $state<HarmonicFunction | null>(null);
  let about = $state(false);
  let borrowedOpen = $state(false);
</script>

<div class="palette">
  <div class="heading">
    <h2 id="chords-title">{chordsIn(key)}</h2>
    <button
      type="button"
      class="choice"
      aria-label={ABOUT_CHORDS_LABEL}
      aria-expanded={about}
      onclick={() => {
        about = !about;
      }}
    >
      ⓘ
    </button>
  </div>
  {#if about}
    <p class="hint">{KINDS_HINT}</p>
    <p class="hint">{NUMERALS_HINT}</p>
    <p class="hint">{ROLL_PROGRESSION_HINT}</p>
  {/if}
  <div class="legend">
    {#each FUNCTION_ORDER as name (name)}
      <button
        type="button"
        class="choice"
        aria-expanded={explained === name}
        onclick={() => {
          explained = explained === name ? null : name;
        }}
      >
        <span class="swatch" data-function={name}></span>{FUNCTION_NAMES[name]}
      </button>
    {/each}
  </div>
  {#if explained !== null}<p class="hint">{FUNCTION_TEXT[explained]}</p>{/if}
  <div class="buttons" role="group" aria-label={KINDS_LABEL}>
    {#each CHORD_KINDS as kind (kind)}
      <button
        type="button"
        class="choice"
        aria-pressed={chordKind === kind}
        onclick={() => {
          onkind(kind);
        }}
      >
        {KIND_LABELS[kind]}
      </button>
    {/each}
  </div>
  {@render row(diatonic)}
  <p class="hint">{full ? FULL_HINT : ADD_HINT}</p>
  {#if borrowed.length > 0}
    {#if wide}
      <h3>{borrowedFrom(key)}</h3>
      {@render borrowedRow()}
    {:else}
      <MoreRow
        label={BORROWED_LABEL}
        open={borrowedOpen}
        ontoggle={() => {
          borrowedOpen = !borrowedOpen;
        }}
      >
        {@render borrowedRow()}
      </MoreRow>
    {/if}
  {/if}
</div>

{#snippet borrowedRow()}
  {@render row(borrowed)}
  <p class="hint">{borrowedHint(key)}</p>
{/snippet}

{#snippet row(chords: readonly Chord[])}
  <div class="buttons">
    {#each chords as chord (chord.degree)}
      <button
        type="button"
        class="choice chord"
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
  .palette {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  .heading {
    display: flex;
    align-items: center;
    gap: var(--space-s);
  }

  h2,
  h3,
  p {
    margin: 0;
  }

  h3 {
    margin-top: var(--space-s);
    font-size: var(--body-text);
  }

  .legend,
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  /* The legend explains the colours; it must not read as more chords to tap. */
  .legend {
    gap: 0;
  }

  .legend button.choice {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    padding-inline: var(--space-xs);
    border-color: transparent;
    background: none;
    color: var(--muted);
    font-size: var(--small-text);
  }

  .legend button.choice[aria-expanded='true'] {
    border-color: var(--border);
    color: var(--text);
  }

  /* Small enough for the three to share a line in the narrowest pane. */
  .swatch {
    width: var(--space-m);
    height: var(--space-m);
    border-radius: var(--space-xs);
    background: var(--function);
  }

  .heading button[aria-expanded='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  button.chord {
    border-left: var(--function-border) solid var(--function);
  }

  button.chord[data-borrowed] {
    border-style: dashed;
    /* The function colour stays whole; dashes would break it up in WebKit. */
    border-left-style: solid;
  }
</style>
