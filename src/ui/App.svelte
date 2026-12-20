<script lang="ts">
  import type { SoundCatalogue } from '$core/arrangement';
  import type { Random } from '$core/random';
  import { displayName } from '$core/theory';
  import { isFull } from '$state/progression';
  import { loadState, saveState } from '$state/saved';
  import type { KeyValueStore } from '$state/saved';

  import { Actions } from './actions.js';
  import { AudioLink } from './audio-link.svelte.js';
  import type { AudioStatus, ConnectAudio } from './audio-link.svelte.js';
  import ChordPalette from './ChordPalette.svelte';
  import { Conductor } from './conductor.svelte.js';
  import FunctionLegend from './FunctionLegend.svelte';
  import ArpControls from './ArpControls.svelte';
  import ChordPartControls from './ChordPartControls.svelte';
  import Explanation from './Explanation.svelte';
  import Explorer from './Explorer.svelte';
  import Presets from './Presets.svelte';
  import ProgressionStrip from './ProgressionStrip.svelte';
  import ProgressionTools from './ProgressionTools.svelte';
  import { SCALE_LABELS } from './scale-copy.js';
  import Settings from './Settings.svelte';
  import { Studio } from './studio.svelte.js';
  import Theme from './Theme.svelte';
  import Transport from './Transport.svelte';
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
  const actions = new Actions(studio, conductor);
  const STATUS_TEXT: Record<AudioStatus, string> = {
    off: 'Sound starts with your first tap.',
    starting: 'Starting sound…',
    on: 'Sound on.',
    paused: 'Sound is paused. Tap a chord or Play to wake it.',
    failed: "Sound couldn't start. You can still build a progression.",
  };

  const settings = $derived(studio.settings);
  const shownBar = $derived(conductor.currentBar ?? studio.selected ?? 0);
  const heading = $derived(
    `${displayName(studio.key.tonic)} ${SCALE_LABELS[settings.scale].toLowerCase()} · ${String(settings.tempo)} BPM · ${settings.meter}`,
  );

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

<Theme />

<main>
  <h1>Astrochord</h1>
  <p class="key">{heading}</p>
  <Settings
    {settings}
    ontonic={actions.changeTonic}
    onscale={actions.changeScale}
    onmeter={actions.changeMeter}
    ontempo={actions.changeTempo}
  />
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
  <ProgressionTools
    canUndo={studio.canUndo}
    onroll={actions.rollProgression}
    onundo={actions.undo}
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
  <Transport
    playing={conductor.playing}
    disabled={studio.progression.length === 0}
    ontoggle={actions.toggle}
  />
  <p class="status" role="status">{STATUS_TEXT[link.status]}</p>
  {#each studio.soundNotices as notice (notice)}
    <p class="notice">{notice}</p>
  {/each}
</main>

<style>
  main {
    box-sizing: border-box;
    min-height: 100dvh;
    max-width: 40rem;
    margin: 0 auto;
    padding: clamp(1rem, 4vw, 3rem);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1.25rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(2rem, 8vw, 3rem);
  }

  .key {
    margin: 0;
    color: var(--muted);
  }

  .status,
  .notice {
    margin: 0;
    font-size: var(--small-text);
    color: var(--muted);
  }
</style>
