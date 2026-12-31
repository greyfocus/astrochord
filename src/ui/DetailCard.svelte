<!-- What opens in a sheet or the right pane, apart from a part's sound and notes. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { PARTS } from '$core/arrangement';
  import type { ChordRef } from '$core/harmony';
  import type { PresetStyle } from '$core/presets';

  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import { DETAIL_TITLES } from './card-copy.js';
  import ChordCard from './ChordCard.svelte';
  import ExportCard from './ExportCard.svelte';
  import KeyTempo from './KeyTempo.svelte';
  import type { LoopShelf } from './loop-shelf.svelte.js';
  import LoopsCard from './LoopsCard.svelte';
  import MenuCard from './MenuCard.svelte';
  import PresetsCard from './PresetsCard.svelte';
  import ProgressionCard from './ProgressionCard.svelte';
  import { keyed, loopKey, MENU_KEY } from './reveal.svelte.js';
  import type { ChordTab, Reveal } from './reveal.svelte.js';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    view: 'chord' | 'key' | 'presets' | 'menu' | 'loops' | 'export' | 'progression';
    studio: Studio;
    actions: Actions;
    reveal: Reveal;
    shelf: LoopShelf;
    wide: boolean;
    /** Moves focus to the card's heading, when what had it goes. */
    onfocusheading: () => void;
  }

  const { view, studio, actions, reveal, shelf, wide, onfocusheading }: Props = $props();

  const selected = $derived(studio.selected);
  const chord = $derived(selected === null ? undefined : studio.chords[selected]);

  function clear(): void {
    actions.clear();
    // The Clear button goes with the chords.
    onfocusheading();
  }

  /** The menu closes, so that the empty page is in view. */
  function startAgain(): void {
    actions.startAgain();
    actions.closeDetail();
  }

  /** Your loops takes the menu's place, and closing it goes back to the menu button. */
  function openLoops(): void {
    reveal.open({ kind: 'loops' }, keyed(MENU_KEY));
  }

  function openExport(): void {
    reveal.open({ kind: 'export' }, keyed(MENU_KEY));
  }

  /** Saves at once; a save that fails, or a loop kept already, opens the list all the same. */
  function saveLoop(): void {
    const id = shelf.save();

    reveal.landing = id === null ? null : loopKey(id);
    openLoops();
  }

  function add(ref: ChordRef): void {
    actions.insert(ref);
    // The suggestion's button goes with the list: the new chord's heading takes its focus.
    void tick().then(onfocusheading);
  }
</script>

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
{:else if view === 'key'}
  <h2 tabindex="-1">{DETAIL_TITLES[view]}</h2>
  <KeyTempo
    settings={studio.settings}
    {wide}
    ontonic={actions.changeTonic}
    onscale={actions.changeScale}
    onmeter={actions.changeMeter}
    ontempo={actions.changeTempo}
    onswing={actions.changeSwing}
  />
{:else if view === 'presets'}
  <h2 tabindex="-1">{DETAIL_TITLES[view]}</h2>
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
  <h2 tabindex="-1">{DETAIL_TITLES[view]}</h2>
  <MenuCard
    sounds={studio.sounds}
    kept={shelf.loops.length}
    empty={studio.progression.length === 0}
    onsave={saveLoop}
    onloops={openLoops}
    onexport={openExport}
    onstartagain={startAgain}
  />
{:else if view === 'loops'}
  <h2 tabindex="-1">{DETAIL_TITLES[view]}</h2>
  <LoopsCard {shelf} empty={studio.progression.length === 0} {onfocusheading} />
{:else if view === 'export'}
  <h2 tabindex="-1">{DETAIL_TITLES[view]}</h2>
  <ExportCard {shelf} sounding={PARTS.some((part) => studio.sounding[part])} />
{:else}
  <h2 tabindex="-1">{DETAIL_TITLES.progression}</h2>
  <ProgressionCard
    key={studio.key}
    chords={studio.chords}
    explanation={studio.explanation}
    preset={studio.preset}
    onclear={clear}
  />
{/if}

<style>
  h2 {
    margin: 0;
  }
</style>
