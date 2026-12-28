// What the engine makes of each note's envelope, rendered offline and measured (ADR 0032).
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import { velocity } from '$core/sound';
import type { Envelope, SoundId } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import { DEFAULT_METER, MS_PER_SECOND, bpm, seconds } from '$core/time';
import type { Seconds } from '$core/time';
import { voiceProgression } from '$core/voicing';
import { ManualTicker } from '$playback/fake-engine';
import { Player, TICK_INTERVAL_MS } from '$playback/player';
import type { SoundEngine, SoundNote } from '$playback/player';
import { ELECTRIC_PIANO, SYNTH_SOUNDS } from '$playback/synth-catalogue';
import { VoiceStock } from '$playback/synth-sounds';

import { ownEnvelope } from './sound-loops-fixtures.js';
import {
  RENDER_TIMEOUT_MS,
  SAMPLE_RATE,
  between,
  engineOn,
  freeByTimers,
  peak,
  renderNotes,
  minus,
  samplesOf,
  single,
  steepest,
} from './sound-render-fixtures.js';

const C3 = midi(60);
const SILENT = 0.001;
/** Not at 0: the output takes a moment to open once the context starts. */
const NOTE_AT = 0.1;

// The engine takes a voice back by the wall clock, which would drop notes before they are rendered.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function offline(length: number): OfflineAudioContext {
  return new OfflineAudioContext(1, Math.ceil(length * SAMPLE_RATE), SAMPLE_RATE);
}

const envelope = (attack: number, decay: number, sustain: number, release: number): Envelope => ({
  attack: seconds(attack),
  decay: seconds(decay),
  sustain,
  release: seconds(release),
});

/** A note of C3 `at` seconds after `NOTE_AT`. */
function noteOf(sound: SoundId, shape: Envelope, at: number, length: number): SoundNote {
  return { ...single(sound, C3, length), time: seconds(NOTE_AT + at), envelope: shape };
}

/** The samples from the first note's start on. */
async function heard(length: number, ...notes: readonly SoundNote[]): Promise<Float32Array> {
  return between(await renderNotes(offline(NOTE_AT + length), notes), NOTE_AT);
}

/** `heard`, with `act` called on the engine once the notes have played for `at` seconds. */
async function heardWith(
  notes: readonly SoundNote[],
  at: number,
  act: (engine: SoundEngine, now: Seconds) => void,
): Promise<Float32Array> {
  const context = offline(NOTE_AT + 1.2);
  const engine = engineOn(context);

  for (const { sound } of notes) await engine.load(sound);

  notes.forEach((note) => {
    engine.play(note);
  });
  void context
    .suspend(NOTE_AT + at)
    .then(() => {
      act(engine, seconds(NOTE_AT + at));
    })
    .then(() => context.resume());

  const samples = between(await samplesOf(context), NOTE_AT);

  engine.dispose();

  return samples;
}

const LONG_RELEASE = envelope(0.01, 1, 0.5, 3);
const LENGTH = 0.3;

describe.each(SYNTH_SOUNDS)('$name', ({ id }) => {
  test('fades while held to the level its sustain gives', async () => {
    const dry = await heard(0.6, noteOf(id, envelope(0.01, 0.15, 0, 0.08), 0, 0.5));
    const held = await heard(0.6, noteOf(id, envelope(0.01, 0.15, 1, 0.08), 0, 0.5));

    expect(peak(dry)).toBeGreaterThan(0.05);
    expect(peak(between(dry, 0.48, 0.5))).toBeLessThan(peak(dry) / 1000);
    expect(peak(between(held, 0.48, 0.5))).toBeGreaterThan(peak(held) / 2);
  });

  test('comes in as slowly as its attack', async () => {
    const samples = await heard(1, noteOf(id, envelope(0.4, 1, 0.5, 0.1), 0, 0.8));

    expect(peak(between(samples, 0, 0.1))).toBeLessThan(peak(samples) / 3);
  });

  test('rings on for its release', async () => {
    const samples = await heard(1, noteOf(id, LONG_RELEASE, 0, LENGTH));

    expect(peak(between(samples, 0.68, 0.72))).toBeGreaterThan(peak(samples) / 100);
  });

  test('rings on without a click when it held nothing and ends early', async () => {
    const samples = await heard(1, noteOf(id, envelope(0.01, 0.3, 0, 3), 0, 0.05));

    // Tone would stop the tone 0.31 seconds in, where its attack and decay would have ended.
    expect(steepest(between(samples, 0.3))).toBeLessThan(
      1.2 * steepest(between(samples, 0.25, 0.3)),
    );
    expect(peak(between(samples, 0.33, 0.36))).toBeGreaterThan(peak(samples) / 100);
  });

  const silentNote = (at: number, change: Partial<SoundNote> = {}): SoundNote => ({
    ...noteOf(id, LONG_RELEASE, at, LENGTH),
    velocity: velocity(0),
    ...change,
  });

  describe.each([
    ['after its end', LENGTH + 0.2],
    ['while it is held', LENGTH - 0.1],
  ])('its long tail, with a note starting %s', (_, at) => {
    const tail = noteOf(id, LONG_RELEASE, 0, LENGTH);
    const soon = at + 0.2;

    test('on the same pitch, falls silent soon', async () => {
      for (const notes of [
        [tail, silentNote(at)],
        // Handed over the other way round.
        [silentNote(at), tail],
        // The one that starts first comes last.
        [tail, silentNote(at + 0.3), silentNote(at)],
      ])
        expect(peak(between(await heard(1.2, ...notes), soon))).toBeLessThan(SILENT);
    });

    test.each<[string, Partial<SoundNote>]>([
      ['on another pitch', { pitch: midi(67) }],
      ['in another channel', { channel: 'chords' }],
    ])('%s, rings on', async (__, change) => {
      const samples = await heard(1.2, tail, silentNote(at, change));

      expect(peak(between(samples, soon))).toBeGreaterThan(10 * SILENT);
    });
  });

  test('its own tail is left as it was by the same pitch again', async () => {
    const own = noteOf(id, ownEnvelope(id), 0, LENGTH);
    const again = { ...silentNote(LENGTH + 0.05), envelope: ownEnvelope(id) };
    const alone = await heard(1.2, own);

    expect(peak(alone)).toBeGreaterThan(0.03);
    expect(peak(minus(await heard(1.2, own, again), alone))).toBeLessThan(1e-6);
  });

  test('stopped after its tail was taken over, fades without a click', async () => {
    const notes = [noteOf(id, LONG_RELEASE, 0, 0.4), silentNote(0.42)];
    const samples = await heardWith(notes, 0.38, (engine, now) => {
      engine.cancelFrom(now);
      engine.releaseAll(now);
    });

    expect(peak(between(samples, 0.58))).toBeLessThan(SILENT);
    expect(steepest(between(samples, 0.37))).toBeLessThanOrEqual(
      steepest(between(samples, 0, 0.37)),
    );
  });

  test('keeps its fade when the note that took its tail over is cancelled', async () => {
    const notes = [noteOf(id, LONG_RELEASE, 0, LENGTH), silentNote(0.5)];
    const samples = await heardWith(notes, 0.4, (engine, now) => {
      engine.cancelFrom(now);
    });

    expect(peak(between(samples, 0.47, 0.5))).toBeGreaterThan(10 * SILENT);
    expect(peak(between(samples, 0.7))).toBeLessThan(SILENT);
    expect(steepest(between(samples, 0.4))).toBeLessThanOrEqual(steepest(between(samples, 0, 0.4)));
  });

  test.each<[string, SoundNote[], number]>([
    ['its own release', [noteOf(id, LONG_RELEASE, 0, 9)], 3],
    ['the fade of a takeover', [noteOf(id, LONG_RELEASE, 0, 9), silentNote(5)], 0.1],
  ])('released early, gives its voice back after %s', async (_, notes, ringsFor) => {
    const giveBack = vi.spyOn(VoiceStock.prototype, 'giveBack');
    const counts: number[] = [];

    await heardWith(notes, 0.5, (engine, now) => {
      engine.cancelFrom(now);
      engine.releaseAll(now);
      giveBack.mockClear();
      // The context stops at the end of a block of samples, up to 3 ms late.
      [ringsFor * MS_PER_SECOND - 10, 20].forEach((ms) => {
        vi.advanceTimersByTime(ms);
        counts.push(giveBack.mock.calls.length);
      });
    });

    expect(counts).toEqual([0, 1]);
  });

  test('sounds as it was made from a voice that played a long, slow note', async () => {
    const second = 3;
    const natural = noteOf(id, ownEnvelope(id), second, 0.4);
    const playAt = seconds(NOTE_AT + second - 0.1);

    const render = async (before: (engine: SoundEngine) => void) => {
      const context = offline(NOTE_AT + second + 1);
      const engine = engineOn(context);

      await engine.load(id);
      before(engine);
      void context
        .suspend(playAt)
        .then(() => {
          freeByTimers();
          engine.play(natural);
        })
        .then(() => context.resume());

      const samples = between(await samplesOf(context), NOTE_AT + second);

      engine.dispose();

      return samples;
    };

    const used = await render((engine) => {
      engine.play(noteOf(id, envelope(2, 3, 1, 3), 0, 1));
    });
    const fresh = await render(() => undefined);

    expect(peak(fresh)).toBeGreaterThan(0.05);
    expect(peak(minus(used, fresh))).toBeLessThan(0.001);
  });
});

/** The fastest arpeggio over two bars of block chords, all in the electric piano. */
function fastestLoop() {
  const [sound] = SYNTH_SOUNDS.filter(({ id }) => id === ELECTRIC_PIANO);

  if (sound === undefined) throw new Error('no electric piano');

  const chords = scaleChords(noteName('C'), 'major', 'seventh').slice(0, 2);

  return arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'spread', voiceLeading: true, range: sound.range }),
    meter: DEFAULT_METER,
    chordPart: { sound, pattern: 'pulse' },
    arp: { sound, settings: { ...DEFAULT_ARP, rate: '1/32', octaves: 3, gate: 'long' }, seed: 1 },
  });
}

test(
  'the longest release keeps no more than 60 voices out on the fastest loop',
  async () => {
    const length = 4;
    const tick = TICK_INTERVAL_MS / MS_PER_SECOND;
    const context = offline(length);
    const engine = engineOn(context);
    const take = vi.spyOn(VoiceStock.prototype, 'take');
    const giveBack = vi.spyOn(VoiceStock.prototype, 'giveBack');
    const ticker = new ManualTicker();
    const player = new Player({
      engine,
      clock: { now: () => seconds(context.currentTime) },
      ticker,
    });
    let most = 0;

    await engine.load(ELECTRIC_PIANO);
    player.setShapes({ chords: LONG_RELEASE, arp: LONG_RELEASE, bass: LONG_RELEASE });
    player.play(fastestLoop(), bpm(200));

    for (let i = 1; i * tick < length; i += 1) {
      void context
        .suspend(i * tick)
        .then(() => {
          vi.advanceTimersByTime(TICK_INTERVAL_MS);
          ticker.tick();
          most = Math.max(most, take.mock.calls.length - giveBack.mock.calls.length);
        })
        .then(() => context.resume());
    }

    const samples = await samplesOf(context);

    engine.dispose();
    expect(peak(between(samples, length - 1))).toBeGreaterThan(0.1);
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThanOrEqual(60);
  },
  RENDER_TIMEOUT_MS,
);
