// What the engine puts out, rendered offline and measured (the bass line spec, section 7). It is here
// because the component project runs in a browser, and ui may import the engine.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SoundId } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundEngine, SoundNote } from '$playback/player';
import { ELECTRIC_PIANO, PLUCK, ROUND_BASS, SYNTH_SOUNDS } from '$playback/synth-catalogue';
import { createLimiter } from '$playback/synth-sounds';

import { LOOPS, LONG_LOOPS, notesOfLoop, shortNotes } from './sound-loops-fixtures.js';
import {
  RENDER_TIMEOUT_MS,
  SAMPLE_RATE,
  between,
  engineOn,
  freeByTimers,
  minus,
  peak,
  renderNotes,
  samplesOf,
  single,
  smallSpeaker,
  withGain,
  withoutCancelAndHold,
  type GainCall,
} from './sound-render-fixtures.js';

const E0 = midi(28);
const C3 = midi(60);
const DB_PER_DECADE = 20;

// The engine takes a voice back by the wall clock, which would drop notes before they are rendered.
// So its timers fire only where a test says so.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

function offline(length: number): OfflineAudioContext {
  return new OfflineAudioContext(1, Math.ceil(length * SAMPLE_RATE), SAMPLE_RATE);
}

function rms(samples: Float32Array): number {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

/** Renders what the engine makes of the notes, sent to `output` or else to the destination. */
function rendered(
  length: number,
  notes: readonly SoundNote[],
  output?: (context: OfflineAudioContext) => AudioNode,
): Promise<Float32Array> {
  const context = offline(length);

  return renderNotes(context, notes, output?.(context));
}

test('E0 can be heard on a small speaker', async () => {
  const length = 0.8;
  const bass = await rendered(length, [single(ROUND_BASS, E0, length)], smallSpeaker);
  const piano = await rendered(length, [single(ELECTRIC_PIANO, C3, length)], smallSpeaker);

  expect(rms(piano)).toBeGreaterThan(0.01);
  expect(DB_PER_DECADE * Math.log10(rms(bass) / rms(piano))).toBeGreaterThanOrEqual(-6);
});

test('the Round bass stops soon', async () => {
  const length = 0.5;
  const samples = await rendered(1.2, [single(ROUND_BASS, E0, length)]);

  expect(peak(between(samples, 0, length))).toBeGreaterThan(0.1);
  expect(peak(between(samples, length + 0.3))).toBeLessThan(0.001);
});

test('the limiter leaves quiet sound alone', async () => {
  const context = offline(1);
  const limiter = createLimiter(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: 440 });

  tone.connect(new GainNode(context, { gain: 0.5 })).connect(limiter.input);
  tone.start();

  const settled = between(await samplesOf(context), 0.5);

  limiter.dispose();

  expect(peak(settled)).toBeGreaterThan(0.5 * 0.98);
  expect(peak(settled)).toBeLessThan(0.5 * 1.02);
});

test('a disposed limiter lets nothing through', async () => {
  const context = offline(0.1);
  const limiter = createLimiter(context, context.destination);
  const tone = new OscillatorNode(context, { frequency: 440 });

  tone.connect(limiter.input);
  tone.start();
  limiter.dispose();

  expect(peak(await samplesOf(context))).toBe(0);
});

/** Not at 0: the output takes a moment to open once the context starts. */
const NOTE_AT = 0.1;

/** The peak of one note alone, so that no other note's tail counts for it. */
async function peakOf(note: SoundNote): Promise<number> {
  const length = NOTE_AT + note.duration + 0.2;

  return peak(await rendered(length, [{ ...note, time: seconds(NOTE_AT) }]));
}

test.each([ELECTRIC_PIANO, PLUCK])(
  'at 1/32 and 200 BPM, each %s note is at least half as loud as at 1/16',
  async (sound) => {
    const [fast, slower] = [shortNotes(sound, '1/32'), shortNotes(sound, '1/16')];

    expect(fast.length).toBeGreaterThan(8);
    expect(fast.map((note) => note.pitch)).toEqual(slower.map((note) => note.pitch));

    for (const [i, note] of fast.entries()) {
      const reference = slower[i] ?? note;

      expect(note.duration).toBeCloseTo(reference.duration / 2, 6);

      const loud = await peakOf(reference);

      expect(loud).toBeGreaterThan(0.01);
      expect(await peakOf(note), `pitch ${String(note.pitch)}`).toBeGreaterThanOrEqual(loud / 2);
    }
  },
);

describe('no loop goes past full scale', () => {
  test.each([...LOOPS, ...LONG_LOOPS])(
    '$name',
    async (loop) => {
      const { notes, length } = notesOfLoop(loop);
      const samples = await rendered(length + 1, notes);

      expect(new Set(notes.map((note) => note.channel))).toEqual(
        new Set(['chords', 'arp', 'bass', 'preview']),
      );
      expect(peak(samples)).toBeGreaterThan(0.3);
      expect(peak(samples)).toBeLessThan(0.95);
    },
    RENDER_TIMEOUT_MS,
  );
});

const CHANGE_AT = 0.3;
const GAIN_NOTE = 0.6;

const HALF = 0.5;

const scaled = (samples: Float32Array) => samples.map((sample) => sample * HALF);

/** `withGain` in a context of its own. */
const gainRender = (calledAt: number, change?: GainCall, atStart?: GainCall) =>
  withGain(offline(GAIN_NOTE), { calledAt, change, atStart });

const later: GainCall = (engine) => {
  engine.setGain('arp', 0, seconds(CHANGE_AT));
};

describe.each([0, 0.1])('a gain set for later, called at %d s', (calledAt) => {
  test('leaves the sound before it as loud, and changes it after', async () => {
    const plain = await gainRender(calledAt);
    const changed = await gainRender(calledAt, later);
    const difference = minus(between(changed, 0, CHANGE_AT), between(plain, 0, CHANGE_AT));

    expect(peak(difference)).toBeLessThan(0.001);
    expect(peak(between(plain, CHANGE_AT + 0.05))).toBeGreaterThan(0.01);
    expect(peak(between(changed, CHANGE_AT + 0.05))).toBeLessThan(0.001);
  });

  test('gives way to a later call without a time', async () => {
    const plain = await gainRender(calledAt);
    const kept = await gainRender(calledAt, (engine) => {
      later(engine);
      engine.setGain('arp', HALF);
    });
    const over = calledAt + 0.05;

    expect(peak(between(plain, over))).toBeGreaterThan(0.01);
    expect(peak(minus(between(kept, over), scaled(between(plain, over))))).toBeLessThan(0.001);
  });
});

test('a second gain for the same time wins, where a param cannot cancel and hold', async () => {
  const plain = await gainRender(0);
  const changed = await gainRender(
    0.1,
    (engine) => {
      withoutCancelAndHold(() => {
        engine.setGain('arp', HALF, seconds(CHANGE_AT));
      });
    },
    later,
  );
  const before = minus(between(changed, 0, CHANGE_AT), between(plain, 0, CHANGE_AT));
  const after = CHANGE_AT + 0.05;

  expect(peak(before)).toBeLessThan(0.001);
  expect(peak(between(plain, after))).toBeGreaterThan(0.01);
  expect(peak(minus(between(changed, after), scaled(between(plain, after))))).toBeLessThan(0.001);
});

/** What befell a voice's first note at `at` seconds, and when the voice plays its second. */
interface Reuse {
  readonly name: string;
  readonly first: { readonly time: number; readonly duration: number };
  readonly at: number;
  readonly free: (engine: SoundEngine) => void;
  readonly second: number;
}

const REUSES: readonly Reuse[] = [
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
async function secondNote(sound: SoundId, reuse: Reuse, afterFirst: boolean) {
  const context = offline(reuse.second + 1);
  const signals = vi.spyOn(context, 'createConstantSource');
  const engine = engineOn(context);
  let built = 0;

  await engine.load(sound);

  const playSecond = () => {
    if (afterFirst) reuse.free(engine);

    const before = signals.mock.calls.length;

    engine.play({ ...single(sound, C3, 0.4), time: seconds(reuse.second) });
    built = signals.mock.calls.length - before;
  };

  if (afterFirst) {
    const { time, duration } = reuse.first;

    engine.play({ ...single(sound, midi(69), duration), time: seconds(time) });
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

describe.each(SYNTH_SOUNDS)('$name', ({ id }) => {
  test.each(REUSES)('sounds the same from a voice $name', async (reuse) => {
    const used = await secondNote(id, reuse, true);
    const fresh = await secondNote(id, reuse, false);
    const difference = used.samples.map((sample, i) => sample - (fresh.samples[i] ?? 0));

    expect(fresh.built).toBeGreaterThan(0);
    expect(used.built).toBe(0);
    expect(peak(fresh.samples)).toBeGreaterThan(0.05);
    expect(peak(difference)).toBeLessThan(0.001);
  });

  test('plays a used voice through its new channel only', async () => {
    const [played, second] = [2.1, 2.2];
    const context = offline(second + 1);
    const engine = engineOn(context);

    await engine.load(id);
    engine.setGain('arp', 0);
    // Not at 0: the output takes a moment to open once the context starts.
    engine.play({ ...single(id, C3, 0.4), channel: 'chords', time: seconds(0.1) });
    void context
      .suspend(played)
      .then(() => {
        freeByTimers();
        engine.play({ ...single(id, C3, 0.4), channel: 'arp', time: seconds(second) });
      })
      .then(() => context.resume());

    const samples = await samplesOf(context);

    engine.dispose();

    expect(peak(between(samples, 0, played))).toBeGreaterThan(0.05);
    expect(peak(between(samples, second))).toBeLessThan(0.001);
  });
});
