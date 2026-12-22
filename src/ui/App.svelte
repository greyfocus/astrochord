<script lang="ts">
  import type { SoundCatalogue } from '$core/arrangement';
  import type { Random } from '$core/random';
  import { isFull } from '$state/progression';
  import { loadState, saveState } from '$state/saved';
  import type { KeyValueStore } from '$state/saved';

  import { Actions } from './actions.js';
  import { AudioLink } from './audio-link.svelte.js';
  import type { ConnectAudio } from './audio-link.svelte.js';
  import ChordPalette from './ChordPalette.svelte';
  import { Conductor } from './conductor.svelte.js';
  import FunctionLegend from './FunctionLegend.svelte';
  import Keyboard from './Keyboard.svelte';
  import DetailView from './DetailView.svelte';
  import { Layout } from './layout.svelte.js';
  import NoteList from './NoteList.svelte';
  import PlayBar from './PlayBar.svelte';
  import Presets from './Presets.svelte';
  import ProgressionTools from './ProgressionTools.svelte';
  import { Reveal } from './reveal.svelte.js';
  import Shell from './Shell.svelte';
  import { shownBar } from './shown-bar.js';
  import { SoundChooser } from './sound-chooser.svelte.js';
  import { spaceTogglesPlay } from './shortcuts.js';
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
  }: {
    connectAudio: ConnectAudio;
    store: KeyValueStore | null;
    catalogue: SoundCatalogue;
    random: Random;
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

  const settings = $derived(studio.settings);
  const status = $derived(STATUS_TEXT[link.status]);
  const covered = $derived(!layout.wide && reveal.detail !== null);
  /** A short window under a sheet has no room for a status that asks for nothing. */
  const quiet = $derived(covered && layout.short && !['failed', 'paused'].includes(link.status));

  /** Escape closes what is open; Space plays or stops, once there is a chord. */
  function shortcut(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;

    if (event.key === 'Escape') {
      // Wide shows the key and tempo controls in the top bar, so a key detail has nothing to close.
      if (!(layout.wide && reveal.detail?.kind === 'key')) actions.closeDetail();
    } else if (studio.progression.length > 0 && spaceTogglesPlay(event)) {
      event.preventDefault();

      // A held key repeats; it must not start and stop the loop over and over.
      if (!event.repeat) actions.toggle();
    }
  }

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

<Shell wide={layout.wide} short={layout.short} {reveal} {covered}>
  {#snippet top()}
    <TopBar {studio} {conductor} {actions} {reveal} wide={layout.wide} {status} />
  {/snippet}
  {#snippet stage()}
    <Stage {studio} {conductor} {actions} {reveal} wide={layout.wide} {covered} />
  {/snippet}
  {#snippet views()}
    {#if studio.chords.length > 0}
      <Keyboard
        sequence={studio.sequence}
        meter={settings.meter}
        bar={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
        position={conductor.position}
      />
      <NoteList
        sequence={studio.sequence}
        chords={studio.chords}
        meter={settings.meter}
        current={conductor.currentBar}
        part="chords"
      />
    {/if}
  {/snippet}
  {#snippet chords()}
    <ChordPalette
      diatonic={studio.palette.diatonic}
      borrowed={studio.palette.borrowed}
      scale={settings.scale}
      chordKind={settings.chordKind}
      disabled={isFull(studio.progression)}
      onpick={actions.tap}
      onkind={actions.changeKind}
    />
    <FunctionLegend />
    <Presets tonic={settings.tonic} scale={settings.scale} onload={actions.loadPreset} />
    <ProgressionTools
      canUndo={studio.canUndo}
      onroll={actions.rollProgression}
      onundo={actions.undo}
    />
  {/snippet}
  {#snippet detail()}
    <DetailView {studio} {conductor} {actions} {chooser} {reveal} wide={layout.wide} />
  {/snippet}
  {#snippet bottom()}
    <PlayBar
      playing={conductor.playing}
      disabled={studio.progression.length === 0}
      position={positionLabel(conductor.currentBar, studio.chords)}
      {status}
      {quiet}
      ontoggle={actions.toggle}
    />
  {/snippet}
</Shell>
