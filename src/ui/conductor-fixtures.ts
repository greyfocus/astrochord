import { vi } from 'vitest';
import type { SoundCatalogue } from '$core/arrangement';
import type { Chord } from '$core/harmony';
import { soundId } from '$core/sound';
import type { SoundId, SoundInfo } from '$core/sound';
import type { Degree } from '$core/theory';
import { seededRandom } from '$core/random';
import { MS_PER_SECOND, seconds } from '$core/time';
import { FakeSoundEngine, ManualClock, ManualTicker, TEST_SOUND } from '$playback/fake-engine';
import { Player, TICK_INTERVAL_MS } from '$playback/player';
import type { LoadOptions } from '$playback/player';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { Actions } from './actions.js';
import { C_AND_G, TEST_CATALOGUE, rigOf, setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import type { ConnectAudio } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import { SoundChooser } from './sound-chooser.svelte.js';
import { Studio } from './studio.svelte.js';
import { studioOf } from './views-fixtures';

/** The palette's diatonic chord on `degree`. */
export function chordOn(studio: Studio, degree: Degree): Chord {
  const found = studio.palette.diatonic.find((c) => c.ref.degree === degree);

  if (found === undefined) throw new Error('no chord');

  return found;
}

/** The pitches of these notes, low to high. */
export const sorted = (notes: readonly { readonly pitch: number }[] | undefined): number[] =>
  (notes ?? []).map((n) => n.pitch).sort((a, b) => a - b);

/** The actions and the sound chooser, wired to each other as the page wires them. */
export function controls(link: AudioLink, studio: Studio, conductor: Conductor, reveal: Reveal) {
  const chooser: SoundChooser = new SoundChooser(link, (part, sound) => {
    actions.choosePartSound(part, sound);
  });
  const actions: Actions = new Actions(studio, conductor, reveal, chooser);

  return { actions, chooser };
}

/** What the player is given of the studio when the whole loop is replaced. */
export const mixOf = ({ parts }: Studio) => ({ levels: parts.levels, shapes: parts.shapes });

/** A stopped conductor over C major triads (by default C and G), its actions, and the fake rig. */
export function stopped(degrees: readonly Degree[] = C_AND_G, parts: Partial<Parts> = {}) {
  const s = setup();
  const studio = studioOf(degrees, parts);

  // The last chord's card is open: what the pair and an insert start from.
  if (degrees.length > 0) studio.select(degrees.length - 1);

  const link = new AudioLink(s.connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();

  return { s, studio, link, conductor, ...controls(link, studio, conductor, reveal) };
}

/** Makes loading `id` wait, other sounds loading at once; the returned function finishes every wait. */
export function deferLoadOf(s: ReturnType<typeof setup>, id: SoundId): () => void {
  const real = s.engine.load.bind(s.engine);
  const finishers: (() => void)[] = [];

  vi.spyOn(s.engine, 'load').mockImplementation((loading) => {
    if (loading !== id) return real(loading);

    return new Promise((resolve) => {
      finishers.push(() => {
        resolve(real(loading));
      });
    });
  });

  return () => {
    for (const finish of finishers.splice(0)) finish();
  };
}

/** Two sounds that have to be downloaded, with their sizes. */
export const BIG_SOUND: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('big'),
  name: 'Big sound',
  downloadBytes: 4_200_000,
};

export const HUGE_SOUND: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('huge'),
  name: 'Huge sound',
  downloadBytes: 31_000_000,
};

export const DOWNLOAD_CATALOGUE: SoundCatalogue = {
  ...TEST_CATALOGUE,
  sounds: [...TEST_CATALOGUE.sounds, BIG_SOUND, HUGE_SOUND],
};

/** A download the test moves and ends by hand. */
export interface Gate {
  readonly sound: SoundId;
  readonly signal: AbortSignal | undefined;
  progress(fraction: number): void;
  finish(): void;
  fail(): void;
}

/**
 * A fake engine whose downloads wait until the test says, even once aborted; sounds that need no
 * download load at once.
 */
export class GatedEngine extends FakeSoundEngine {
  readonly gates: Gate[] = [];

  constructor() {
    super(DOWNLOAD_CATALOGUE.sounds, { loaded: false });
  }

  override load(sound: SoundId, options: LoadOptions = {}): Promise<void> {
    const now = () => super.load(sound);

    if (!this.sounds().some((s) => s.id === sound && s.downloadBytes > 0)) return now();

    return new Promise((resolve, reject) => {
      this.gates.push({
        sound,
        signal: options.signal,
        progress: (fraction) => options.onProgress?.(fraction),
        finish: () => {
          resolve(now());
        },
        fail: () => {
          reject(new Error('offline'));
        },
      });
    });
  }

  /** The latest download asked for. */
  get gate(): Gate {
    const gate = this.gates.at(-1);

    if (gate === undefined) throw new Error('no download was asked for');

    return gate;
  }
}

/** The page's audio with a `GatedEngine`, its clock and ticker moved by the test. */
export function gatedSetup() {
  const engine = new GatedEngine();
  const clock = new ManualClock();
  const ticker = new ManualTicker();
  const player = new Player({ engine, clock, ticker });
  const connectAudio = vi.fn(() => Promise.resolve(rigOf({ player, engine })));

  /** Ticks to `time` as the interval ticker would, from where the clock stands. */
  function tickTo(time: number): void {
    while (clock.time < time) {
      clock.time = seconds(Math.min(time, clock.time + TICK_INTERVAL_MS / MS_PER_SECOND));
      ticker.tick();
    }
  }

  return { engine, player, connectAudio, tickTo };
}

/**
 * C, with the arpeggiator on unless `parts` says otherwise, over sounds to download: the studio,
 * the conductor and the chooser on one audio link, which connects to a `GatedEngine`.
 */
export function gatedView(parts: Partial<Parts> = {}, connect?: ConnectAudio) {
  const s = gatedSetup();
  const arp = { ...DEFAULT_PARTS.arp, on: true };
  const studio = new Studio(
    {
      ...DEFAULT_STATE,
      progression: [{ degree: 1, borrowed: false, seventh: false }],
      parts: { ...DEFAULT_PARTS, arp, ...parts },
    },
    vi.fn(),
    DOWNLOAD_CATALOGUE,
    seededRandom(1),
  );
  const link = new AudioLink(connect ?? s.connectAudio);
  const conductor = new Conductor(link, studio);

  return { s, studio, link, conductor, ...controls(link, studio, conductor, new Reveal()) };
}
