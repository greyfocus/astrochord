<!--
  The name, then the key button (compact) or the key and tempo controls, Undo and Play (wide),
  and the menu.
-->
<script lang="ts">
  import type { Actions } from './actions.js';
  import type { Conductor } from './conductor.svelte.js';
  import KeyTempo from './KeyTempo.svelte';
  import PlayBar from './PlayBar.svelte';
  import { UNDO_LABEL, UNDO_TEXT } from './preset-copy.js';
  import { KEY_BUTTON_KEY, MENU_KEY, UNDO_KEY } from './reveal.svelte.js';
  import type { Reveal } from './reveal.svelte.js';
  import { keyButtonLabel, MENU_LABEL } from './stage-copy.js';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
    status: string;
    /** Whether the status is for screen readers only. */
    quiet: boolean;
  }

  const { studio, conductor, actions, reveal, wide, status, quiet }: Props = $props();

  /** Undo disables its own button: the progression it brought back takes focus. */
  function undo(): void {
    actions.undo();
    reveal.focusProgression();
  }
</script>

<header class:wide>
  <h1>Astrochord</h1>
  {#if wide}
    <KeyTempo
      settings={studio.settings}
      {wide}
      ontonic={actions.changeTonic}
      onscale={actions.changeScale}
      onmeter={actions.changeMeter}
      ontempo={actions.changeTempo}
      onswing={actions.changeSwing}
    />
    <div class="transport">
      {@render menu()}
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
      <PlayBar
        playing={conductor.playing}
        disabled={studio.progression.length === 0}
        position=""
        {status}
        {quiet}
        ontoggle={actions.toggle}
      />
    </div>
  {:else}
    <button
      type="button"
      class="choice opens key"
      data-focus-key={KEY_BUTTON_KEY}
      aria-expanded={reveal.isOpen({ kind: 'key' })}
      onclick={(event) => {
        actions.toggleDetail({ kind: 'key' }, event.currentTarget);
      }}
    >
      {keyButtonLabel(studio.settings, studio.key)}
    </button>
    {@render menu()}
  {/if}
</header>

{#snippet menu()}
  <button
    type="button"
    class="choice opens"
    data-focus-key={MENU_KEY}
    aria-label={MENU_LABEL}
    aria-expanded={reveal.isOpen({ kind: 'menu' })}
    onclick={(event) => {
      actions.toggleDetail({ kind: 'menu' }, event.currentTarget);
    }}
  >
    ☰
  </button>
{/snippet}

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-s);
  }

  h1 {
    margin: 0 auto 0 0;
    font-size: 1.25rem;
  }

  /* One line with the name and the menu: a narrow screen wraps its text instead. */
  .key {
    min-width: 0;
    padding-block: 0;
    font-size: var(--small-text);
    line-height: 1.2;
  }

  /* The narrowest phones: less room round the name, so the key takes two lines at most. */
  @media (max-width: 22.5rem) {
    header {
      gap: var(--space-xs);
    }

    h1 {
      font-size: var(--small-text);
    }

    .key {
      padding-inline: var(--space-xs);
    }
  }

  /*
   * One row from 1024 pixels. Its boxes stand on one line, each with its label above it, and what
   * Play has to say takes the label's place over the transport, so nothing it says moves the panes.
   */
  .wide {
    --bar-gap: clamp(var(--space-s), 4.5vw - 2.5rem, 1.5rem);
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-s) var(--bar-gap);
  }

  /* Level with the boxes, and set apart from the first of them. */
  .wide h1 {
    display: flex;
    align-items: center;
    height: var(--touch-target);
    margin: 0;
    padding-right: var(--bar-gap);
    border-right: var(--control-border);
  }

  .transport {
    position: relative;
    display: flex;
    gap: var(--space-s);
    margin-left: auto;
    /* The room the labels take beside it, kept when large text wraps the bar. */
    --label-line: calc(1.25 * var(--small-text) + var(--space-xs));
    padding-top: var(--label-line);
  }

  .transport :global(.play button) {
    min-width: 6rem;
  }

  /*
   * On the label line; a longer message grows a second line up into the bar's padding. It keeps to
   * the transport's side, clear of the last label at 1024 pixels.
   */
  .transport :global(.messages) {
    position: absolute;
    right: 0;
    bottom: calc(100% - var(--label-line) + var(--space-xs));
    width: max-content;
    max-width: max(100%, 26vw);
    text-align: right;
    text-wrap: balance;
    pointer-events: none;
  }
</style>
