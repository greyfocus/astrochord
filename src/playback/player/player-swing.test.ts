/** A new swing, which waits for the next eighth and strikes nothing twice (ADR 0039). */
import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { DEFAULT_DRUMS, DRUM_KEYS } from '$core/drums';
import type { DrumSettings } from '$core/drums';
import {
  FULL_SWING,
  HEAVY_SWING,
  LIGHT_SWING,
  NO_SWING,
  SLIGHT_SWING,
  straightOf,
  swungSequence,
} from '$core/swing';
import type { Swing } from '$core/swing';
import { DEFAULT_TEMPO, stepCount } from '$core/time';
import {
  C,
  G,
  STEP,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
  doubles,
  handLoop,
  loopWithArp,
  started,
  t,
} from '$playback/fake-engine';
import type { StruckNote } from '$playback/fake-engine';

const BAR = 16;
/** In the fake engine every hit but the open hat rings for a second. */
const HIT_STEPS = 1 / STEP;
const LONG_SIXTEENTHS: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/16', gate: 'long' };
/** Funk with a ride on every eighth and an open hat between two of them. */
const FUNK: DrumSettings = {
  ...DEFAULT_DRUMS,
  beat: 'funk',
  bent: [
    { drum: 'open', hits: 1, rotate: 3 },
    { drum: 'ride', hits: 8, rotate: 0 },
  ],
};
/** Eighth triplets, their last note open. */
const SHUFFLE: DrumSettings = {
  ...DEFAULT_DRUMS,
  beat: 'shuffle',
  bent: [{ drum: 'open', hits: 4, rotate: 2 }],
};

/** A loop without swing, and its parts written in triplets. */
interface Written {
  readonly straight: Sequence;
  readonly still: ReadonlySet<Part>;
}

const written = (straight: Sequence, ...still: Part[]): Written => ({
  straight,
  still: new Set(still),
});

const swing = ({ straight, still }: Written, by: Swing) => swungSequence(straight, by, still);

/** Bass notes that start between two eighths and end there or on one. */
const OFF_BEAT_BASS: Sequence = {
  length: stepCount(2 * BAR),
  events: handLoop(
    2 * BAR,
    [1, 4, 40],
    [7, 2, 43],
    [11, 5, 40],
    [16, 3, 41],
    [21, 11, 45],
  ).events.map((e): NoteEvent => ({ ...e, part: 'bass' })),
};

const CHORDS = loopWithArp({ degrees: [C, G], arp: null });
const ARP = loopWithArp({ degrees: [C, G], arp: LONG_SIXTEENTHS, chordsOff: true });
const DRUMS = loopWithArp({ degrees: [C, G], arp: null, chordsOff: true, drums: FUNK });

const together = (...loops: readonly Sequence[]): Sequence => ({
  length: CHORDS.length,
  events: loops.flatMap((loop) => loop.events),
});

const LOOPS: Readonly<Record<string, Written>> = {
  'a held chord': written(CHORDS),
  'a long 1/16 arpeggio': written(ARP),
  'an off-beat bass': written(OFF_BEAT_BASS),
  drums: written(DRUMS),
  'every part': written(together(CHORDS, ARP, OFF_BEAT_BASS, DRUMS)),
  'one bar': written(loopWithArp({ degrees: [C], arp: LONG_SIXTEENTHS, drums: FUNK })),
  'a strum on an odd step': written(
    loopWithArp({ degrees: [C, G], arp: null, chordPattern: 'funk', strum: 'fast' }),
  ),
  'held notes strummed on odd steps': written(
    loopWithArp({ degrees: [C, G], arp: null, chordPattern: 'push', strum: 'slow' }),
  ),
  'triplets beside an off-beat bass': written(
    together(
      loopWithArp({
        degrees: [C, G],
        arp: { ...LONG_SIXTEENTHS, rate: '1/8T' },
        chordsOff: true,
        drums: SHUFFLE,
      }),
      OFF_BEAT_BASS,
    ),
    'arp',
    'drums',
  ),
};

/** Plays a loop, ticked up to `at` steps in, with the clock left there. */
function playingSwung(loop: Written, by: Swing, at: number) {
  const parts = started([TEST_SOUND, TEST_SOUND_2, TEST_KIT]);

  parts.player.play(swing(loop, by), DEFAULT_TEMPO, by);
  parts.tickThrough(t(0) - STEP / 4, t(at) - 0.001);
  parts.at(t(at));

  return parts;
}

const inSteps = (time: number) => ((time - t(0)) / STEP).toFixed(4);

/** Part, start, pitch and end of each note, in steps, starting before the step `to`. */
const heard = (struck: readonly StruckNote[], to: number) =>
  struck
    .filter((n) => n.time < t(to) - 1e-6)
    .map((n) => `${n.channel} ${inSteps(n.time)} ${String(n.pitch)} ${inSteps(n.end)}`)
    .sort();

interface Placed {
  readonly event: NoteEvent;
  readonly start: number;
  readonly end: number;
}

/** The notes of every pass of a loop up to the step `to`. */
function placed(sequence: Sequence, to: number): readonly Placed[] {
  return Array.from(
    { length: Math.ceil(to / sequence.length) },
    (_, pass) => pass * sequence.length,
  ).flatMap((pass) =>
    sequence.events.map((event) => ({
      event,
      start: pass + event.start,
      end: pass + event.start + event.length,
    })),
  );
}

/**
 * What must sound of a loop whose swing changes at `at`: the old one's notes up to the next eighth
 * and the new one's from there. One held across it ends where the new swing has it end, unless it
 * has begun and the end has only moved later. A hit is left as it is.
 */
function expected(
  loop: Written,
  [from, by]: readonly [Swing, Swing],
  { at, to }: { readonly at: number; readonly to: number },
): readonly string[] {
  const eighth = Math.ceil(at / 2) * 2;
  const after = placed(swing(loop, by), to);

  const row = ({ event, start }: Placed, end: number) => {
    const { part, pitch } = event;
    const rings = part === 'drums' && pitch !== DRUM_KEYS.open;

    return `${part} ${start.toFixed(4)} ${String(pitch)} ${(rings ? start + HIT_STEPS : end).toFixed(4)}`;
  };

  const old = placed(swing(loop, from), to)
    .filter(({ start }) => start < eighth - 1e-6)
    .map((note) => {
      const like = after.find(
        ({ event, start }) =>
          event.part === note.event.part &&
          event.pitch === note.event.pitch &&
          Math.abs(start - event.start - (note.start - note.event.start)) < 1e-6 &&
          Math.abs(straightOf(event).start - straightOf(note.event).start) < 1e-6,
      );

      if (like === undefined) throw new Error('No like');

      if (note.event.part === 'drums' || note.end <= eighth + 1e-6) return row(note, note.end);

      return row(note, note.start < at ? Math.min(note.end, like.end) : like.end);
    });

  const rest = after.filter(({ start }) => start > eighth - 1e-6 && start < to - 1e-6);

  return [...old, ...rest.map((note) => row(note, note.end))].sort();
}

const CHANGES: readonly (readonly [string, Swing, Swing])[] = [
  ['on', NO_SWING, FULL_SWING],
  ['up', SLIGHT_SWING, FULL_SWING],
  ['down', HEAVY_SWING, LIGHT_SWING],
  ['off', HEAVY_SWING, NO_SWING],
];

/** Each side of odd steps and of the places they move to, on an eighth, and by the bar line. */
const MOMENTS = [0.4, 1.05, 1.5, 2, 3.03, 3.2, 5.6, 7.9, 12.5, 14.6, 15.1, 15.5, 31.2];

describe.each(Object.entries(LOOPS))('A new swing under %s', (_name, loop) => {
  describe.each(CHANGES)('turned %s', (_way, from, by) => {
    it.each(MOMENTS)('at step %s strikes each note once, in its own swing', (at) => {
      const to = Math.ceil(at / 2) * 2 + 2 * BAR;
      const { player, engine, tickThrough } = playingSwung(loop, from, at);

      player.setSequence(swing(loop, by), { swing: by });
      tickThrough(t(at), t(to));

      expect(heard(engine.struck, to)).toEqual(expected(loop, [from, by], { at, to }));
      expect(doubles(engine.struck)).toEqual([]);
    });
  });
});

describe('A new swing', () => {
  it('leaves a ride ringing and an open hat to its own end', () => {
    const loop = LOOPS.drums ?? written(DRUMS);
    const { player, engine } = playingSwung(loop, NO_SWING, 7.3);
    const before = engine.struck.filter((n) => n.time < t(7.3)).map((n) => n.end);

    player.setSequence(swing(loop, HEAVY_SWING), { swing: HEAVY_SWING });

    expect(before.length).toBeGreaterThan(0);
    expect(engine.struck.filter((n) => n.time < t(7.3)).map((n) => n.end)).toEqual(before);
  });

  it('keeps the position in the loop while it waits', () => {
    const { player, at } = playingSwung(written(CHORDS), NO_SWING, 4.5);

    player.setSequence(CHORDS, { swing: FULL_SWING });

    expect(player.currentPosition()).toBeCloseTo(4.5, 6);
    expect(player.currentStep()).toBe(4);
    at(t(5.25));
    expect(player.currentPosition()).toBeCloseTo(5.25, 6);
    at(t(6.5));
    expect(player.currentPosition()).toBeCloseTo(6.5, 6);
  });

  it('is taken once when a late tick comes after its eighth', () => {
    const loop = written(together(CHORDS, ARP));
    const { player, engine, tickThrough } = playingSwung(loop, NO_SWING, 2.5);

    player.setSequence(swing(loop, FULL_SWING), { swing: FULL_SWING });
    tickThrough(t(7.5), t(BAR));

    const chords = engine.struck.filter((n) => n.channel === 'chords' && n.time < t(BAR) - 1e-6);

    expect(new Set(chords.map((n) => inSteps(n.time)))).toEqual(new Set(['0.0000']));
    chords.forEach((n) => {
      expect(n.end).toBeCloseTo(t(BAR), 6);
    });
    expect(doubles(engine.struck)).toEqual([]);
  });
});
