<!-- The name, then the key button (compact) or the key and tempo controls and Play (wide). -->
<script lang="ts">
  import type { Actions } from './actions.js';
  import type { Conductor } from './conductor.svelte.js';
  import KeyTempo from './KeyTempo.svelte';
  import PlayBar from './PlayBar.svelte';
  import type { Reveal } from './reveal.svelte.js';
  import { keyButtonLabel } from './stage-copy.js';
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
      class="choice"
      data-focus-key="key"
      aria-expanded={reveal.isOpen({ kind: 'key' })}
      onclick={(event) => {
        actions.toggleDetail({ kind: 'key' }, event.currentTarget);
      }}
    >
      {keyButtonLabel(studio.settings, studio.key)}
    </button>
  {/if}
</header>

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s) 1rem;
  }

  h1 {
    margin: 0;
    font-size: 1.5rem;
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
    --second-line: calc(var(--small-text) * 2.5);
    position: relative;
    padding-bottom: var(--second-line);
    justify-content: flex-start;
    align-items: flex-start;
    column-gap: var(--space-m);
  }

  .transport {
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
