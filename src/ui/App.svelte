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
  import ArpControls from './ArpControls.svelte';
  import ChordPartControls from './ChordPartControls.svelte';
  import DetailView from './DetailView.svelte';
  import Explanation from './Explanation.svelte';
  import Explorer from './Explorer.svelte';
  import { Layout } from './layout.svelte.js';
  import PlayBar from './PlayBar.svelte';
  import Presets from './Presets.svelte';
  import ProgressionStrip from './ProgressionStrip.svelte';
  import ProgressionTools from './ProgressionTools.svelte';
  import { Reveal } from './reveal.svelte.js';
  import Shell from './Shell.svelte';
  import { spaceTogglesPlay } from './shortcuts.js';
  import { positionLabel, STATUS_TEXT } from './stage-copy.js';
  import { Studio } from './studio.svelte.js';
  import Theme from './Theme.svelte';
  import TopBar from './TopBar.svelte';
  import WhatPlays from './WhatPlays.svelte';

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
  const actions = new Actions(studio, conductor, reveal);
  const layout = new Layout();

  const settings = $derived(studio.settings);
  const shownBar = $derived(conductor.currentBar ?? studio.selected ?? 0);
  const status = $derived(STATUS_TEXT[link.status]);
  const covered = $derived(!layout.wide && reveal.detail !== null);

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

<Shell wide={layout.wide} {reveal} {covered}>
  {#snippet top()}
    <TopBar {studio} {conductor} {actions} {reveal} wide={layout.wide} {status} />
  {/snippet}
  {#snippet stage()}
    <ProgressionStrip
      chords={studio.chords}
      current={conductor.currentBar}
      selected={studio.selected}
      full={isFull(studio.progression)}
      onselect={actions.select}
      onremove={actions.remove}
      onmove={actions.move}
      onclear={actions.clear}
    />
    <Explorer
      key={studio.key}
      kind={settings.chordKind}
      sound={studio.chordSound.id}
      explored={studio.explored}
      exploredIndex={studio.exploredIndex}
      next={studio.next}
      builtVoicing={studio.builtVoicing}
      full={isFull(studio.progression)}
      onadd={actions.insert}
      onhear={actions.hearPair}
    />
    <Explanation
      key={studio.key}
      chords={studio.chords}
      explanation={studio.explanation}
      preset={studio.preset}
    />
    <ChordPartControls
      settings={studio.parts.chords}
      sound={studio.chordSound}
      sounds={catalogue.sounds}
      onchange={actions.changeChordPart}
      onroll={actions.rollChordPart}
    />
    <ArpControls
      settings={studio.parts.arp}
      sound={studio.arpSound}
      sounds={catalogue.sounds}
      meter={settings.meter}
      onchange={actions.changeArp}
      onroll={actions.rollArpSeed}
    />
    <WhatPlays
      sequence={studio.sequence}
      chords={studio.chords}
      meter={settings.meter}
      {shownBar}
      position={conductor.position}
    />
    {#each studio.soundNotices as notice (notice)}
      <p class="hint">{notice}</p>
    {/each}
  {/snippet}
  {#snippet chords()}
    <Presets tonic={settings.tonic} scale={settings.scale} onload={actions.loadPreset} />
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
    <ProgressionTools
      canUndo={studio.canUndo}
      onroll={actions.rollProgression}
      onundo={actions.undo}
    />
  {/snippet}
  {#snippet detail()}
    <DetailView {studio} {actions} {reveal} wide={layout.wide} />
  {/snippet}
  {#snippet bottom()}
    <PlayBar
      playing={conductor.playing}
      disabled={studio.progression.length === 0}
      position={positionLabel(conductor.currentBar, studio.chords)}
      {status}
      ontoggle={actions.toggle}
    />
  {/snippet}
</Shell>
