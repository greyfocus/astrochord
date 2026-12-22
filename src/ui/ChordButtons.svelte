<!-- The chord buttons, and under them Presets, Roll dice and, on compact screens, Undo. -->
<script lang="ts">
  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import ChordPalette from './ChordPalette.svelte';
  import { PRESETS_LABEL, ROLL_PROGRESSION_LABEL, UNDO_LABEL, UNDO_TEXT } from './preset-copy.js';
  import type { Reveal } from './reveal.svelte.js';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    studio: Studio;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
  }

  const { studio, actions, reveal, wide }: Props = $props();

  let roll = $state<HTMLButtonElement>();

  /** Undo disables its own button, so focus moves to the roll button. */
  function undo(): void {
    actions.undo();
    roll?.focus();
  }
</script>

<section id="chord-buttons" aria-labelledby="chords-title">
  <ChordPalette
    key={studio.key}
    diatonic={studio.palette.diatonic}
    borrowed={studio.palette.borrowed}
    chordKind={studio.settings.chordKind}
    full={isFull(studio.progression)}
    {wide}
    onpick={actions.tap}
    onkind={actions.changeKind}
  />
  <div class="tools">
    <button
      type="button"
      class="choice"
      data-focus-key="presets"
      aria-expanded={reveal.isOpen({ kind: 'presets' })}
      onclick={(event) => {
        actions.toggleDetail({ kind: 'presets' }, event.currentTarget);
      }}
    >
      {PRESETS_LABEL}
    </button>
    <button type="button" class="choice" bind:this={roll} onclick={actions.rollProgression}>
      {ROLL_PROGRESSION_LABEL}
    </button>
    {#if !wide}
      <button
        type="button"
        class="choice"
        data-focus-key="undo"
        aria-label={UNDO_LABEL}
        disabled={!studio.canUndo}
        onclick={undo}
      >
        {UNDO_TEXT}
      </button>
    {/if}
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  button[aria-expanded='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }
</style>
