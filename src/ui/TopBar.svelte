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
  }

  const { studio, conductor, actions, reveal, wide, status }: Props = $props();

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
    />
    <div class="transport">
      {@render menu()}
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
      <PlayBar
        playing={conductor.playing}
        disabled={studio.progression.length === 0}
        position=""
        {status}
        ontoggle={actions.toggle}
      />
    </div>
  {:else}
    <button
      type="button"
      class="choice key"
      data-focus-key="key"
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
    class="choice"
    data-focus-key="menu"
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
      font-size: var(--body-text);
    }

    .key {
      padding-inline: var(--space-xs);
    }
  }

  button[aria-expanded='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  /*
   * The controls stay on one line from 1024 pixels. The scale hint and what Play says share a
   * second line of fixed height, out of the flow, so their text never moves the panes below.
   */
  .wide {
    flex-wrap: wrap;
    --second-line: calc(var(--small-text) * 2.5);
    position: relative;
    padding-bottom: var(--second-line);
    justify-content: flex-start;
    align-items: flex-start;
    column-gap: var(--space-s);
  }

  .wide h1 {
    margin: 0;
  }

  /* Its buttons stand level with the controls, under their labels. */
  .transport {
    align-self: flex-end;
    display: flex;
    align-items: flex-start;
    gap: var(--space-s);
    margin-left: auto;
  }

  .wide :global(.under),
  .transport :global(.messages) {
    position: absolute;
    bottom: 0;
    line-height: 1.25;
  }

  .wide :global(.under) {
    left: 0;
    max-width: 40%;
  }

  .transport :global(.messages) {
    right: 0;
    max-width: 60%;
    text-align: right;
  }

  .transport :global(.messages p) {
    margin: 0;
  }
</style>
