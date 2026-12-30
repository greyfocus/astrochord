// A voice used again, rendered: after each thing that can befall its first note, its second sounds as
// one from a new voice. The context is the test file's: only two files may make one (ADR 0032).
import { vi } from 'vitest';

import type { SoundId } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundEngine } from '$playback/player';

import {
  between,
  engineOn,
  freeByTimers,
  minus,
  samplesOf,
  single,
} from './sound-render-fixtures.js';

const C3 = midi(60);
const SECOND_NOTE_SECONDS = 0.4;
const FIRST_NOTE_AT = 0.1;
/** The first note's pitch, unlike the second's. */
const A3 = midi(69);

/** What befell a voice's first note at `at` seconds, and when the voice plays its second. */
interface Reuse {
  readonly name: string;
  readonly first: { readonly time: number; readonly duration: number };
  readonly at: number;
  readonly free: (engine: SoundEngine) => void;
  readonly second: number;
}

export const REUSES: readonly Reuse[] = [
  {
    name: 'that played out',
    first: { time: 0, duration: 0.2 },
    at: 2,
    free: freeByTimers,
    second: 2.1,
  },
  {
    name: 'taken back in the middle of its note',
    first: { time: 0, duration: 1 },
    at: 0.3,
    free: freeByTimers,
    second: 0.4,
  },
  {
    name: 'whose note was cancelled',
    first: { time: 0.5, duration: 1 },
    at: 0,
    free: (engine) => {
      engine.cancelFrom(seconds(0));
    },
    second: 0.3,
  },
];

/** Renders the second note, after the first one or in a new engine; `built` counts what it built. */
async function secondNote(
  context: OfflineAudioContext,
  sound: SoundId,
  reuse: Reuse,
  afterFirst: boolean,
) {
  const signals = vi.spyOn(context, 'createConstantSource');
  const engine = engineOn(context);
  let built = 0;

  await engine.load(sound);

  const playSecond = () => {
    if (afterFirst) reuse.free(engine);

    const before = signals.mock.calls.length;

    engine.play({ ...single(sound, C3, SECOND_NOTE_SECONDS), time: seconds(reuse.second) });
    built = signals.mock.calls.length - before;
  };

  if (afterFirst) {
    const { time, duration } = reuse.first;

    engine.play({ ...single(sound, A3, duration), time: seconds(time) });
  }

  if (reuse.at === 0) playSecond();
  else
    void context
      .suspend(reuse.at)
      .then(playSecond)
      .then(() => context.resume());

  const samples = between(await samplesOf(context), reuse.second);

  engine.dispose();

  return { samples, built };
}

/** The second note from the voice that played the first, from a new one, and how they differ. */
export async function usedAndFresh(
  contextOf: (length: number) => OfflineAudioContext,
  sound: SoundId,
  reuse: Reuse,
) {
  const used = await secondNote(contextOf(reuse.second + 1), sound, reuse, true);
  const fresh = await secondNote(contextOf(reuse.second + 1), sound, reuse, false);

  return { used, fresh, difference: minus(used.samples, fresh.samples) };
}

/**
 * A note on the chords' channel until `played`, then one at `second` from the same voice on the
 * arpeggio's, which is silent.
 */
export async function throughNewChannel(
  context: OfflineAudioContext,
  sound: SoundId,
  { played, second }: { readonly played: number; readonly second: number },
): Promise<Float32Array> {
  const engine = engineOn(context);
  const note = single(sound, C3, SECOND_NOTE_SECONDS);

  await engine.load(sound);
  engine.setGain('arp', 0);
  // Not at 0: the output takes a moment to open once the context starts.
  engine.play({ ...note, channel: 'chords', time: seconds(FIRST_NOTE_AT) });
  void context
    .suspend(played)
    .then(() => {
      freeByTimers();
      engine.play({ ...note, channel: 'arp', time: seconds(second) });
    })
    .then(() => context.resume());

  const samples = await samplesOf(context);

  engine.dispose();

  return samples;
}
