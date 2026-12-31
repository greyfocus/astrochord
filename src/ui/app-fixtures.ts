import { expect, vi, onTestFinished } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import type { Part, SoundCatalogue } from '$core/arrangement';
import { PRESETS } from '$core/presets';
import { seededRandom } from '$core/random';
import { noteName, scaleChords } from '$core/theory';
import type { Degree, Midi } from '$core/theory';
import {
  DEFAULT_METER,
  DEFAULT_TEMPO,
  FASTEST_TEMPO,
  secondsPerStep,
  stepsPerBar,
} from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { VoicedChord } from '$core/voicing';
import {
  TEST_BASS,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
  rig as playbackRig,
} from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { DEFAULT_STATE, SAVE_VERSION, STORAGE_KEY } from '$state/saved';
import type { KeyValueStore } from '$state/saved';
import type { AudioRig, ConnectAudio } from './audio-link.svelte.js';
import App from './App.svelte';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { counting } from './keeper-fixtures';
import { Studio } from './studio.svelte.js';

/** The test catalogue: the chord part's sound is also the fallback, the other parts have their own. */
export const TEST_CATALOGUE: SoundCatalogue = {
  sounds: [TEST_SOUND, TEST_SOUND_2, TEST_BASS, TEST_KIT],
  defaults: {
    chords: TEST_SOUND.id,
    arp: TEST_SOUND_2.id,
    bass: TEST_BASS.id,
    drums: TEST_KIT.id,
  },
  fallback: TEST_SOUND.id,
};

/** A wake that reports an alive context. */
export function aliveWake() {
  return vi.fn(() => Promise.resolve(true));
}

export function rigOf(fake: Pick<AudioRig, 'player' | 'engine'>, wake = aliveWake()): AudioRig {
  return {
    player: fake.player,
    engine: fake.engine,
    wake,
    close: vi.fn(),
    running: () => true,
    onRunningChange: () => undefined,
  };
}

export function setup() {
  const fake = playbackRig();
  const wake = aliveWake();
  const rig = rigOf(fake, wake);
  const connectAudio = vi.fn(() => Promise.resolve(rig));

  return { ...fake, wake, connectAudio };
}

export async function tapChord(screen: Screen, label: string): Promise<void> {
  await screen.getByRole('button', { name: label, exact: true }).click();
}

/** The lane of a part, whether or not it shows. */
export function lane(screen: Screen, part: Part) {
  const found = screen.container.querySelector<HTMLElement>(`[data-focus-key="lane-${part}"]`);

  if (found === null) throw new Error(`no ${part} lane`);

  return page.elementLocator(found);
}

/** Opens a part's notes by tapping its lane. */
export async function openLane(screen: Screen, part: Part): Promise<void> {
  await lane(screen, part).click();
}

/** Opens a part's sound with the button on its lane. */
export async function openSound(screen: Screen, part: Part): Promise<void> {
  const name = new RegExp(
    `^${{ chords: 'Chord', arp: 'Arp', bass: 'Bass', drums: 'Drum' }[part]} sound`,
  );

  await screen.getByRole('button', { name }).click();
}

/** The close button of whatever is open: a sheet, a part's panel or, when wide, the pane. */
export const closeButton = (screen: Screen) =>
  screen.getByRole('button', { name: /^Close (sheet|pane|panel)$/ });

/** Closes it, and waits until a panel has moved away. */
export async function closeDetail(screen: Screen): Promise<void> {
  await closeButton(screen).click();
  await expect.element(closeButton(screen)).not.toBeInTheDocument();
}

/** Opens the key and tempo sheet of the compact layout, which the tests run in by default. */
export async function openKey(screen: Screen): Promise<void> {
  await screen.getByRole('button', { name: /▾$/ }).click();
}

/** Presses one of the buttons of a group in the key and tempo sheet, such as `Scale`. */
export async function chooseIn(screen: Screen, group: string, name: string): Promise<void> {
  await screen
    .getByRole('group', { name: group, exact: true })
    .getByRole('button', { name, exact: true })
    .click();
}

/** In the open presets card: a preset then changes the chords and scale alone. */
export async function presetsUnstyled(screen: Screen): Promise<void> {
  await screen.getByRole('switch', { name: 'Play it in its style' }).click();
}

/** Presses the progression card's Clear, then closes the sheet again. */
export async function clearProgression(screen: Screen): Promise<void> {
  await screen.getByRole('button', { name: 'Explain the progression' }).click();
  await screen.getByRole('button', { name: 'Clear', exact: true }).click();
  await closeDetail(screen);
}

/** An in-memory store, so no test touches the real `localStorage`. */
export function memoryStore(record?: unknown): KeyValueStore {
  const items = new Map<string, string>();

  if (record !== undefined) items.set(STORAGE_KEY, JSON.stringify(record));

  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

export type Screen = Awaited<ReturnType<typeof render>>;

/** Renders the page with the test catalogue. */
export function renderApp(props: { connectAudio: ConnectAudio; store: KeyValueStore | null }) {
  return render(App, {
    catalogue: TEST_CATALOGUE,
    random: seededRandom(1),
    keeper: counting(),
    ...props,
  });
}

export const BAR = secondsPerStep(DEFAULT_TEMPO) * stepsPerBar(DEFAULT_METER);
/** How far into a bar the tests stop the clock. */
export const INTO_BAR = 0.05;

export const IN_BAR_2 = START_DELAY + BAR + INTO_BAR;

export const chip = (screen: Screen, name: string) =>
  screen.getByRole('button', { name, exact: true });

/** The sorted pitches of a chord voiced close on its own: a loop's first chord as the page plays it (a first voicing never depends on voice leading). */
export function chordPitches(chord: VoicedChord | undefined): Midi[] {
  if (chord === undefined) throw new Error('no chord');

  const voicing = voiceProgression([chord], {
    style: 'close',
    voiceLeading: false,
    range: TEST_SOUND.range,
  });

  return voicing
    .flat()
    .map((n) => n.pitch)
    .sort((x, y) => x - y);
}

/** The sorted pitches of chord `index` of the progression, voice-led as the page plays it. */
export function ledPitches(chords: readonly VoicedChord[], index: number): Midi[] {
  const voicing = voiceProgression(chords, {
    style: 'close',
    voiceLeading: true,
    range: TEST_SOUND.range,
  })[index];

  if (voicing === undefined) throw new Error('no chord');

  return voicing.map((n) => n.pitch).sort((x, y) => x - y);
}

/** The C major triads with these degrees, in order. */
export function triads(...degrees: Degree[]): VoicedChord[] {
  const all = scaleChords(noteName('C'), 'major', 'triad');

  return degrees.map((degree) => {
    const found = all.find((c) => c.degree === degree);

    if (found === undefined) throw new RangeError(`No triad on degree ${String(degree)}`);

    return found;
  });
}

const TONIC: Degree = 1;
const DOMINANT: Degree = 5;

/** The degrees of C and G in C major, the progression most conductor tests play. */
export const C_AND_G: readonly Degree[] = [TONIC, DOMINANT];

/** A conductor over a studio of C major triads (by default I and V), already playing. */
export async function playing(degrees: readonly Degree[] = C_AND_G) {
  const s = setup();
  const studio = new Studio(
    {
      ...DEFAULT_STATE,
      progression: degrees.map((degree) => ({ degree, borrowed: false, seventh: false })),
    },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
  const link = new AudioLink(s.connectAudio);
  const conductor = new Conductor(link, studio);

  conductor.toggle();
  await vi.waitFor(() => {
    expect(s.player.isPlaying()).toBe(true);
  });

  return { s, studio, link, conductor };
}

/** Lets every pending microtask and timer-free continuation run. */
export const settle = () => new Promise((resolve) => setTimeout(resolve));

/** The tiles of the progression, apart from the lists of the views below it. */
export const progression = (screen: Screen) =>
  screen.getByLabelText('Your progression').getByRole('listitem');

/** Replaces `load` with one that waits; the returned functions finish the loads in order. */
export function deferLoads(s: ReturnType<typeof setup>): (() => void)[] {
  const real = s.engine.load.bind(s.engine);
  const finish: (() => void)[] = [];

  vi.spyOn(s.engine, 'load').mockImplementation(
    (id) =>
      new Promise((resolve) => {
        finish.push(() => {
          resolve(real(id));
        });
      }),
  );

  return finish;
}

/** Finishes every deferred load, and those they lead to, in order. */
export async function finishLoads(finish: (() => void)[]): Promise<void> {
  // The first loads are asked for only once the audio link has answered.
  await settle();

  while (finish.length > 0) {
    finish.shift()?.();
    await settle();
  }
}

/** The Minor riff preset (i–♭VI–♭VII–i), which also sets the scale to minor. */
export function minorRiff() {
  const found = PRESETS.find((preset) => preset.id === 'minor-riff');

  if (found === undefined) throw new Error('no preset');

  return found;
}

/** The four chords most page tests build. */
export const LOOP = ['C · I', 'Am · vi', 'F · IV', 'G · V'];

/** The page at this size, with the four chords tapped in. */
export async function mountLoop(width = 414, height = 896) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  for (const chord of LOOP) await tapChord(screen, chord);

  return { s, screen };
}

/** As stored, the settings beside the rest: the longest scale name and the fastest tempo. */
export const LONGEST = {
  ...DEFAULT_STATE,
  ...DEFAULT_STATE.settings,
  version: SAVE_VERSION,
  scale: 'minor',
  tempo: FASTEST_TEMPO,
};

/** Until the test ends, letters as wide as those GitHub's machines draw for `system-ui`. */
export function widenLetters(): void {
  document.body.style.fontFamily = "'DejaVu Sans', Verdana, sans-serif";
  onTestFinished(() => {
    document.body.style.fontFamily = '';
  });
}
