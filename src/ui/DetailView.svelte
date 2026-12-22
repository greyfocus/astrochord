<!-- What is open: in the sheet on compact screens, in the right pane on wide ones. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { Actions } from './actions.js';
  import { CLOSE_PANE_LABEL, DETAIL_TITLES } from './card-copy.js';
  import KeyTempo from './KeyTempo.svelte';
  import ProgressionCard from './ProgressionCard.svelte';
  import type { Reveal } from './reveal.svelte.js';
  import Sheet from './Sheet.svelte';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    studio: Studio;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
  }

  const { studio, actions, reveal, wide }: Props = $props();

  let root = $state<HTMLElement>();
  let heading = $state<HTMLElement>();

  /** The pane always shows the progression card; the sheet shows only what is open. */
  const view = $derived.by(() => {
    if (wide) return 'progression';

    const kind = reveal.detail?.kind;

    return kind === 'key' || kind === 'progression' ? kind : null;
  });
  /** The pane can be closed back to its own card only when something was opened in it. */
  const closable = $derived(reveal.detail !== null && reveal.detail.kind !== 'key');

  // Opening moves focus to the heading.
  $effect(() => {
    if (reveal.detail !== null) void tick().then(() => heading?.focus());
  });

  // A change of layout builds the detail anew: focus that was in it must not fall to the body.
  let builtWide = untrack(() => wide);

  $effect.pre(() => {
    if (wide === builtWide) return;

    builtWide = wide;

    if (root?.contains(document.activeElement) !== true) return;

    void tick().then(() => {
      if (heading?.isConnected === true) heading.focus();
      else reveal.focusProgression();
    });
  });

  function clear(): void {
    actions.clear();
    // The Clear button goes with the chords.
    heading?.focus();
  }
</script>

{#snippet content(shown: 'key' | 'progression')}
  <h2 bind:this={heading} tabindex="-1">{DETAIL_TITLES[shown]}</h2>
  {#if shown === 'key'}
    <KeyTempo
      settings={studio.settings}
      {wide}
      ontonic={actions.changeTonic}
      onscale={actions.changeScale}
      onmeter={actions.changeMeter}
      ontempo={actions.changeTempo}
    />
  {:else}
    <ProgressionCard
      key={studio.key}
      chords={studio.chords}
      explanation={studio.explanation}
      preset={studio.preset}
      onclear={clear}
    />
  {/if}
{/snippet}

<div class="detail" bind:this={root}>
  {#if view === null}
    <!-- Nothing is open. -->
  {:else if wide}
    {#if closable}
      <button
        type="button"
        class="choice"
        aria-label={CLOSE_PANE_LABEL}
        onclick={actions.closeDetail}
      >
        ✕
      </button>
    {/if}
    {@render content(view)}
  {:else}
    <Sheet label={DETAIL_TITLES[view]} onclose={actions.closeDetail}>
      {@render content(view)}
    </Sheet>
  {/if}
</div>

<style>
  .detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  button {
    align-self: flex-end;
  }

  h2 {
    margin: 0;
  }
</style>
