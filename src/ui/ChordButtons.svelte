<!--
  New idea, Presets, Roll chords, Clear all and, on compact screens, Undo, and under them the
  chord buttons. The line comes first: an idea changes how many rows the chord buttons take, and
  above them New idea stays under the finger.
-->
<script lang="ts">
  import type { Chord } from '$core/harmony';
  import { isFull } from '$state/progression';
  import { isClear } from '$state/session';

  import type { Actions } from './actions.js';
  import ChordPalette from './ChordPalette.svelte';
  import { HeldView } from './held-view.svelte.js';
  import { CLEAR_ALL_LABEL, NEW_IDEA_LABEL } from './idea-copy.js';
  import { PRESETS_LABEL, ROLL_PROGRESSION_LABEL, UNDO_LABEL, UNDO_TEXT } from './preset-copy.js';
  import { PRESETS_KEY, UNDO_KEY } from './reveal.svelte.js';
  import type { Reveal } from './reveal.svelte.js';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    studio: Studio;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
  }

  const { studio, actions, reveal, wide }: Props = $props();

  const buttons = new HeldView(
    () => studio.progression,
    () => ({ key: studio.key, chordKind: studio.settings.chordKind, ...studio.palette }),
  );

  /** For a frame the buttons may still name chords of the key and kind before: a tap adds none. */
  function pick(chord: Chord): void {
    if (!buttons.holding) actions.tap(chord);
  }

  /** Undo disables its own button: the progression it brought back takes focus. */
  function undo(): void {
    actions.undo();
    reveal.focusProgression();
  }
</script>

<section id="chord-buttons" aria-labelledby="chords-title">
  <div class="tools" class:wide>
    <button type="button" class="choice idea" onclick={actions.newIdea}>{NEW_IDEA_LABEL}</button>
    <button
      type="button"
      class="choice opens"
      data-focus-key={PRESETS_KEY}
      aria-expanded={reveal.isOpen({ kind: 'presets' })}
      onclick={(event) => {
        actions.toggleDetail({ kind: 'presets' }, event.currentTarget);
      }}
    >
      {PRESETS_LABEL}
    </button>
    <button type="button" class="choice" onclick={actions.rollProgression}>
      {ROLL_PROGRESSION_LABEL}
    </button>
    <button
      type="button"
      class="choice clear"
      disabled={isClear(studio.session.saved)}
      onclick={actions.clearAll}
    >
      {CLEAR_ALL_LABEL}
    </button>
    {#if !wide}
      <button
        type="button"
        class="choice"
        data-focus-key={UNDO_KEY}
        aria-label={UNDO_LABEL}
        disabled={!studio.canUndo}
        onclick={undo}
      >
        {UNDO_TEXT}
      </button>
    {/if}
  </div>
  <ChordPalette
    {...buttons.shown}
    full={isFull(studio.progression)}
    {wide}
    onpick={pick}
    onkind={actions.changeKind}
  />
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

  /* A button wraps to another line sooner than its words do. */
  .tools button {
    white-space: nowrap;
  }

  /* As wide as the pane, like the chord buttons, and set apart from them. */
  .tools.wide {
    display: grid;
    grid-template-columns: repeat(2, minmax(max-content, 1fr));
    padding-bottom: var(--space-m);
    border-bottom: var(--control-border);
  }

  .wide .idea,
  .wide .clear {
    grid-column: 1 / -1;
  }
</style>
