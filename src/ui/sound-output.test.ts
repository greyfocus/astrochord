// What the engine puts out, rendered offline and measured (the bass line spec, section 7). It is here
// because the component project runs in a browser, and ui may import the engine.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SoundId } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import type { SoundNote } from '$playback/player';
import { ELECTRIC_PIANO, PLUCK, ROUND_BASS, SYNTH_SOUNDS } from '$playback/synth-catalogue';

import {
  KIT_IDS,
  drumNote,
  everyDrumNotes,
  fadedFrom,
  funkNotes,
  limiterDelay,
  openHats,
  renderCalled,
  stopAll,
  twoKicks,
  type EngineCall,
} from './sound-drums-fixtures.js';
import { LOOPS, LONG_LOOPS, loudestLoop, notesOfLoop, shortNotes } from './sound-loops-fixtures.js';
import {
  CHANGE_AT,
  HALF,
  NOTE_AT,
  RENDER_TIMEOUT_MS,
  SAMPLE_RATE,
  between,
  engineOn,
  gainRendererOn,
  later,
  minus,
  peak,
  peakAlone,
  renderNotes,
  rms,
  scaled,
  single,
  smallSpeaker,
  toneThroughLimiter,
  withoutCancelAndHold,
} from './sound-render-fixtures.js';
import { REUSES, throughNewChannel, usedAndFresh } from './voice-reuse-fixtures.js';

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
  const settled = between(await toneThroughLimiter(offline(1), { level: HALF }), HALF);

  expect(peak(settled)).toBeGreaterThan(0.5 * 0.98);
  expect(peak(settled)).toBeLessThan(0.5 * 1.02);
});

test('a disposed limiter lets nothing through', async () => {
  const samples = await toneThroughLimiter(offline(0.1), { level: 1, disposed: true });

  expect(peak(samples)).toBe(0);
});

test.each([ELECTRIC_PIANO, PLUCK])(
  'at 1/32 and 200 BPM, each %s note is at least half as loud as at 1/16',
  async (sound) => {
    const [fast, slower] = [shortNotes(sound, '1/32'), shortNotes(sound, '1/16')];

    expect(fast.length).toBeGreaterThan(8);
    expect(fast.map((note) => note.pitch)).toEqual(slower.map((note) => note.pitch));

    for (const [i, note] of fast.entries()) {
      const reference = slower[i] ?? note;

      expect(note.duration).toBeCloseTo(reference.duration / 2, 6);

      const loud = await peakAlone(rendered, reference);

      expect(loud).toBeGreaterThan(0.01);
      expect(await peakAlone(rendered, note), `pitch ${String(note.pitch)}`).toBeGreaterThanOrEqual(
        loud / 2,
      );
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

const gainRender = gainRendererOn(offline);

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

describe.each(SYNTH_SOUNDS)('$name', ({ id }) => {
  test.each(REUSES)('sounds the same from a voice $name', async (reuse) => {
    const { used, fresh, difference } = await usedAndFresh(offline, id, reuse);

    expect(fresh.built).toBeGreaterThan(0);
    expect(used.built).toBe(0);
    expect(peak(fresh.samples)).toBeGreaterThan(0.05);
    expect(peak(difference)).toBeLessThan(0.001);
  });

  test('plays a used voice through its new channel only', async () => {
    const [played, second] = [2.1, 2.2];
    const samples = await throughNewChannel(offline(second + 1), id, { played, second });

    expect(peak(between(samples, 0, played))).toBeGreaterThan(0.05);
    expect(peak(between(samples, second))).toBeLessThan(0.001);
  });
});

/** A sample this large or larger would clip. */
const FULL_SCALE = 1;

describe.each(KIT_IDS)('the %s', (kit) => {
  test('has a kick that can be heard on a small speaker', async () => {
    const samples = await rendered(0.4, [drumNote(kit, 'kick', NOTE_AT)], smallSpeaker);

    expect(peak(samples)).toBeGreaterThan(0.1);
  });

  test('fades an open hat out over 12 ms where a closed one comes', async () => {
    const late = await limiterDelay(offline(0.1));
    const hats = await openHats((notes) => rendered(0.5, notes), kit, NOTE_AT);
    const from = hats.end + late;

    expect(peak(between(hats.ringing, from, from + 0.012))).toBeGreaterThan(0.02);
    expect(peak(minus(hats.ended, fadedFrom(hats.ringing, from)))).toBeLessThan(0.002);
  });

  test('plays a loud kick at the level it was chosen at', async () => {
    const samples = await rendered(0.5, [drumNote(kit, 'kick', NOTE_AT)]);

    // The kick's own peak, 0.95, at the drums' gain, 0.52.
    expect(peak(samples)).toBeCloseTo(0.95 * 0.52, 2);
  });

  test('cuts no kick short for the next one', async () => {
    const { first, difference } = await twoKicks((notes) => rendered(0.6, notes), kit, NOTE_AT);

    expect(peak(between(first, NOTE_AT + 0.1, 0.4))).toBeGreaterThan(0.01);
    expect(peak(difference)).toBeLessThan(0.001);
  });

  test('is silent soon after Stop, with a ride ringing', async () => {
    const at = 0.3;
    const notes = [drumNote(kit, 'ride', NOTE_AT), drumNote(kit, 'kick', 0.5)];
    const samples = await renderCalled(offline(0.8), notes, { at, call: stopAll });

    expect(peak(between(samples, at - 0.05, at))).toBeGreaterThan(0.001);
    expect(peak(between(samples, at + 0.05))).toBeLessThan(0.001);
  });

  test.each([
    { name: 'Funk', drumsOf: funkNotes },
    { name: 'every drum on every step', drumsOf: everyDrumNotes },
  ])(
    'stays under full scale with $name over the loudest loop',
    async ({ drumsOf }) => {
      const loop = loudestLoop();
      const { notes, length } = notesOfLoop(loop);
      const samples = await rendered(length + 1, [...notes, ...drumsOf(kit, loop.tempo)]);

      expect(peak(samples)).toBeLessThan(FULL_SCALE);
    },
    RENDER_TIMEOUT_MS,
  );
});

describe('the drums channel', () => {
  const [kit] = KIT_IDS as [SoundId];
  const at = 0.3;
  const ride = (call: EngineCall['call']) =>
    renderCalled(offline(0.8), [drumNote(kit, 'ride', NOTE_AT)], { at, call });

  test('silences a ringing ride when its gain goes to 0', async () => {
    const samples = await ride((engine) => {
      engine.setGain('drums', 0);
    });

    expect(peak(between(samples, at - 0.05, at))).toBeGreaterThan(0.001);
    expect(peak(between(samples, at + 0.05))).toBeLessThan(0.001);
  });

  test('keeps a ride ringing when the chords are released', async () => {
    const plain = await rendered(0.8, [drumNote(kit, 'ride', NOTE_AT)]);
    const released = await ride((engine, time) => {
      engine.releaseAll(time, 'chords');
    });

    expect(peak(between(plain, at + 0.05))).toBeGreaterThan(0.001);
    expect(peak(minus(released, plain))).toBeLessThan(0.001);
  });
});

test('a kit is loaded once however often asked, and dropped', async () => {
  const [kit, other] = KIT_IDS as [SoundId, SoundId];
  const engine = engineOn(offline(0.1));

  await Promise.all([engine.load(kit), engine.load(kit)]);
  await engine.load(kit);
  await expect(engine.load(kit, { signal: AbortSignal.abort() })).rejects.toMatchObject({
    name: 'AbortError',
  });

  expect(engine.isLoaded(kit)).toBe(true);
  expect(() => {
    engine.play(drumNote(other, 'kick'));
  }).toThrow('not loaded');

  engine.play({ ...drumNote(kit, 'kick'), pitch: C3 });
  engine.unload(kit);

  expect(engine.isLoaded(kit)).toBe(false);
  engine.dispose();
});
