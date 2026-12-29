<script lang="ts">
  import { untrack } from 'svelte';

  import type { SoundCatalogue } from '$core/arrangement';
  import type { Random } from '$core/random';
  import { loadState, saveState } from '$state/saved';
  import type { KeyValueStore } from '$state/saved';

  import { Actions } from './actions.js';
  import { AudioLink } from './audio-link.svelte.js';
  import type { ConnectAudio } from './audio-link.svelte.js';
  import ChordButtons from './ChordButtons.svelte';
  import { Conductor } from './conductor.svelte.js';
  import Keyboard from './Keyboard.svelte';
  import DetailView from './DetailView.svelte';
  import { Layout } from './layout.svelte.js';
  import { LoopShelf } from './loop-shelf.svelte.js';
  import type { Keeper } from './loop-shelf.svelte.js';
  import NoteList from './NoteList.svelte';
  import PlayBar from './PlayBar.svelte';
  import { Reveal } from './reveal.svelte.js';
  import RollView from './RollView.svelte';
  import { partCells } from './part-cells.js';
  import Shell from './Shell.svelte';
  import { shownBar } from './shown-bar.js';
  import { SoundChooser } from './sound-chooser.svelte.js';
  import { composing, spaceTogglesPlay } from './shortcuts.js';
  import Stage from './Stage.svelte';
  import { positionLabel, STATUS_TEXT } from './stage-copy.js';
  import { Studio } from './studio.svelte.js';
  import Theme from './Theme.svelte';
  import TopBar from './TopBar.svelte';

  const {
    connectAudio,
    store,
    catalogue,
    random,
    keeper,
  }: {
    connectAudio: ConnectAudio;
    store: KeyValueStore | null;
    catalogue: SoundCatalogue;
    random: Random;
    keeper: Keeper;
  } = $props();

  // The link and the studio keep the first props; they never change.
  // svelte-ignore state_referenced_locally
  const link = new AudioLink(connectAudio);
  // svelte-ignore state_referenced_locally
  const studio = new Studio(
    loadState(store),
    (state) => {
      saveState(store, state);
    },
    catalogue,
    random,
  );
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();
  const chooser: SoundChooser = new SoundChooser(link, (part, sound) => {
    actions.choosePartSound(part, sound);
  });
  const actions: Actions = new Actions(studio, conductor, reveal, chooser);
  const layout = new Layout();
  // svelte-ignore state_referenced_locally
  const shelf = new LoopShelf(studio, store, keeper, actions.takeover);
  const detailKind = $derived(reveal.detail?.kind);

  const settings = $derived(studio.settings);
  const status = $derived(STATUS_TEXT[link.status]);
  /** Compact with a part's panel open, which leaves the page as it is and takes it out of use. */
  const paneled = $derived(!layout.wide && reveal.detail?.kind === 'part');
  /** Compact with a sheet open, which pins the stage over it. */
  const covered = $derived(!layout.wide && reveal.detail !== null && !paneled);
  /** Only a status that asks for something shows; screen readers hear every one. */
  const quiet = $derived(!['failed', 'paused'].includes(link.status));

  /** A held Escape repeats, and closes one thing only; the large notes close by themselves. */
  function escape(event: KeyboardEvent): void {
    if (event.repeat || reveal.roll !== null) return;

    // Wide shows the key and tempo controls in the top bar, so a key detail has nothing to close.
    if (!(layout.wide && reveal.detail?.kind === 'key')) actions.closeDetail();
  }

  /** Escape closes what is open; Space plays or stops, once there is a chord. */
  function shortcut(event: KeyboardEvent): void {
    // A key that an input method is composing with is its own.
    if (event.defaultPrevented || composing(event)) return;

    if (event.key === 'Escape') {
      escape(event);
    } else if (studio.progression.length > 0 && spaceTogglesPlay(event)) {
      event.preventDefault();

      // A held key repeats; it must not start and stop the loop over and over.
      if (!event.repeat) actions.toggle();
    }
  }

  // The list is read as the menu or Your loops opens, and its Undo and notice go as the latter
  // closes. The menu, the one way back, drops what was said since. On the kind alone: a tablet
  // turned builds the card anew, which changes neither.
  $effect(() => {
    const kind = detailKind;

    if (kind !== 'menu' && kind !== 'loops') return;

    untrack(() => {
      if (kind === 'menu') shelf.leave();

      shelf.refresh();
    });

    if (kind !== 'loops') return;

    return () => {
      untrack(() => {
        shelf.leave();
      });
    };
  });

  $effect(() => {
    if (!conductor.playing) return;

    let frame = requestAnimationFrame(function follow() {
      conductor.poll();
      frame = requestAnimationFrame(follow);
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  });
</script>

<svelte:window onkeydown={shortcut} />
<Theme />

<Shell wide={layout.wide} short={layout.short} {reveal} {covered} {paneled}>
  {#snippet top()}
    <TopBar {studio} {conductor} {actions} {reveal} wide={layout.wide} {status} {quiet} />
  {/snippet}
  {#snippet stage()}
    <Stage
      {studio}
      {conductor}
      {actions}
      {reveal}
      wide={layout.wide}
      short={layout.short}
      {covered}
      {paneled}
    />
  {/snippet}
  {#snippet views()}
    {#if studio.chords.length > 0}
      <Keyboard
        sequence={studio.sequence}
        meter={settings.meter}
        bar={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
        outlined={studio.listedPart}
        partsOn={studio.partsOn}
        position={conductor.position}
      />
      {#if studio.listedPart !== null}
        <NoteList
          sequence={studio.sequence}
          chords={studio.chords}
          meter={settings.meter}
          current={conductor.currentBar}
          part={studio.listedPart === 'bass' ? null : studio.listedPart}
          bass={studio.partsOn.bass}
          walking={studio.parts.bass.pattern === 'walking'}
        />
      {/if}
    {/if}
  {/snippet}
  {#snippet chords()}
    <ChordButtons {studio} {actions} {reveal} wide={layout.wide} />
  {/snippet}
  {#snippet detail()}
    <DetailView {studio} {conductor} {actions} {chooser} {reveal} {shelf} wide={layout.wide} />
  {/snippet}
  {#snippet bottom()}
    <PlayBar
      playing={conductor.playing}
      disabled={studio.progression.length === 0}
      position={positionLabel(conductor.currentBar, studio.chords)}
      {status}
      {quiet}
      hintBeside
      onclose={paneled ? actions.closeDetail : undefined}
      ontoggle={actions.toggle}
    />
  {/snippet}
</Shell>
<!-- Beside the page, not in it: it stays open however the layout under it changes. -->
{#if reveal.roll !== null}
  <RollView
    part={reveal.roll}
    {studio}
    cells={partCells(reveal.roll, studio.parts.arp, studio.settings.meter)}
    {conductor}
    {reveal}
    {status}
    {quiet}
    ontoggle={actions.toggle}
  />
{/if}
