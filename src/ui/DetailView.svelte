<!-- What is open: in the sheet on compact screens, in the right pane on wide ones. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { ChordRef } from '$core/harmony';
  import type { PresetStyle } from '$core/presets';

  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import { CLOSE_PANE_LABEL, DETAIL_TITLES } from './card-copy.js';
  import { chordLabel } from './chord-label.js';
  import ChordCard from './ChordCard.svelte';
  import type { Conductor } from './conductor.svelte.js';
  import KeyTempo from './KeyTempo.svelte';
  import MenuCard from './MenuCard.svelte';
  import PartSheet from './PartSheet.svelte';
  import PresetsCard from './PresetsCard.svelte';
  import ProgressionCard from './ProgressionCard.svelte';
  import type { ChordTab, Reveal } from './reveal.svelte.js';
  import Sheet from './Sheet.svelte';
  import type { SoundChooser } from './sound-chooser.svelte.js';
  import type { Studio } from './studio.svelte.js';
  import { PART_CAPTIONS } from './views-copy.js';

  interface Props {
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    chooser: SoundChooser;
    reveal: Reveal;
    wide: boolean;
  }

  const { studio, conductor, actions, chooser, reveal, wide }: Props = $props();

  let root = $state<HTMLElement>();

  const selected = $derived(studio.selected);
  const chord = $derived(selected === null ? undefined : studio.chords[selected]);
  const part = $derived(reveal.detail?.kind === 'part' ? reveal.detail.part : null);
  /** The pane shows the progression card unless a chord or a part is; the sheet what is open. */
  const view = $derived.by(() => {
    const kind = reveal.detail?.kind;

    if (kind === 'chord' && chord !== undefined) return 'chord';

    if (kind === 'part') return 'part';

    if (kind === 'presets' || kind === 'menu') return kind;

    if (wide) return 'progression';

    return kind === 'key' || kind === 'progression' ? kind : null;
  });
  const label = $derived.by(() => {
    if (view === 'chord') return chord === undefined ? '' : chordLabel(chord);

    if (view === 'part') return part === null ? '' : PART_CAPTIONS[part];

    return view === null ? '' : DETAIL_TITLES[view];
  });

  const heading = () => root?.querySelector<HTMLElement>('h2');

  // Another detail starts from its top (the sheet's body and the pane keep their scroll otherwise),
  // and opening one moves focus to its heading. Without scrolling: a sheet still rising would take
  // the page with it in WebKit.
  $effect(() => {
    const opened = reveal.detail !== null;

    void tick().then(() => {
      const scroller = root?.querySelector('.body') ?? root?.closest('[data-pane]');

      if (scroller) scroller.scrollTop = 0;

      if (opened) heading()?.focus({ preventScroll: true });
    });
  });

  // A change of layout builds the detail anew: focus that was in it must not fall to the body.
  let builtWide = untrack(() => wide);

  $effect.pre(() => {
    if (wide === builtWide) return;

    builtWide = wide;

    if (root?.contains(document.activeElement) !== true) return;

    void tick().then(() => {
      const next = heading();

      if (next) next.focus();
      else reveal.focusProgression();
    });
  });

  function clear(): void {
    actions.clear();
    // The Clear button goes with the chords.
    heading()?.focus();
  }

  /** The menu closes, so that the empty page is in view. */
  function startAgain(): void {
    actions.startAgain();
    actions.closeDetail();
  }

  function add(ref: ChordRef): void {
    actions.insert(ref);
    // The suggestion's button goes with the list: the new chord's heading takes its focus.
    void tick().then(() => heading()?.focus());
  }
</script>

{#snippet content()}
  {#if view === 'chord' && chord !== undefined && selected !== null}
    <ChordCard
      key={studio.key}
      kind={studio.settings.chordKind}
      sound={studio.chordSound.id}
      {chord}
      index={selected}
      count={studio.chords.length}
      next={studio.next}
      builtVoicing={studio.builtVoicing}
      explanation={studio.explanation}
      full={isFull(studio.progression)}
      tab={reveal.chordTab}
      ontab={(tab: ChordTab) => {
        reveal.chordTab = tab;
      }}
      onadd={add}
      onhear={actions.hearPair}
      onmove={actions.move}
      onremove={actions.remove}
    />
  {:else if view === 'part' && part !== null}
    <h2 tabindex="-1">{label}</h2>
    <PartSheet
      {part}
      {studio}
      {conductor}
      {actions}
      {chooser}
      {reveal}
      {wide}
      onpart={actions.switchPart}
    />
  {:else if view === 'key'}
    <h2 tabindex="-1">{label}</h2>
    <KeyTempo
      settings={studio.settings}
      {wide}
      ontonic={actions.changeTonic}
      onscale={actions.changeScale}
      onmeter={actions.changeMeter}
      ontempo={actions.changeTempo}
    />
  {:else if view === 'presets'}
    <h2 tabindex="-1">{label}</h2>
    <PresetsCard
      tonic={studio.settings.tonic}
      scale={studio.settings.scale}
      style={reveal.presetStyle}
      current={studio.preset}
      onstyle={(style: PresetStyle) => {
        reveal.presetStyle = style;
      }}
      styled={reveal.presetStyled}
      onstyled={() => {
        reveal.presetStyled = !reveal.presetStyled;
      }}
      onidea={() => {
        actions.newStyleIdea(reveal.presetStyle);
      }}
      onload={actions.loadPreset}
    />
  {:else if view === 'menu'}
    <h2 tabindex="-1">{label}</h2>
    <MenuCard sounds={studio.sounds} onstartagain={startAgain} />
  {:else}
    <h2 tabindex="-1">{label}</h2>
    <ProgressionCard
      key={studio.key}
      chords={studio.chords}
      explanation={studio.explanation}
      preset={studio.preset}
      onclear={clear}
    />
  {/if}
{/snippet}

<div class="detail" class:wide class:closable={view !== 'progression'} bind:this={root}>
  {#if view === null}
    <!-- Nothing is open. -->
  {:else if wide}
    <!-- The progression card is the pane's own: there is nothing to close it back to. -->
    {#if view !== 'progression'}
      <button
        type="button"
        class="choice close"
        aria-label={CLOSE_PANE_LABEL}
        onclick={actions.closeDetail}
      >
        ✕
      </button>
    {/if}
    {@render content()}
  {:else}
    <Sheet {label} onclose={actions.closeDetail}>
      {@render content()}
    </Sheet>
  {/if}
</div>

<style>
  .detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  .wide {
    position: relative;
  }

  /* The heading's line is as high as the other panes', and ✕ stands at its end. */
  .wide > :global(h2:first-of-type) {
    min-height: var(--touch-target);
    align-content: center;
  }

  .wide.closable > :global(h2:first-of-type) {
    padding-right: calc(var(--touch-target) + var(--space-s));
  }

  .close {
    position: absolute;
    top: 0;
    right: 0;
  }

  h2 {
    margin: 0;
  }
</style>
