/**
 * Bars that change, move, come and go under the playhead, with two or three parts and tempo
 * changes, against an oracle that works out for each part what must sound. It knows the loops,
 * the tempo changes and when a part is silent after an edit that changed it (ADR 0024, 0028).
 */
import { describe, expect, it } from 'vitest';

import { PITCHED_PARTS } from '$core/arrangement';
import type { NoteEvent, PitchedPart, PositionMap, Sequence } from '$core/arrangement';
import { seededRandom } from '$core/random';
import type { Random } from '$core/random';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds, step, stepCount } from '$core/time';
import { FIRST_STEP_AT, Oracle, doubles, handLoop, started } from '$playback/fake-engine';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed + 1);
const BAR = 16;
const MOST_BARS = 4;
const END = 16;
/** How far from a change of the oracle a sample must be, in seconds. */
const MARGIN = 0.001;

type Notes = readonly (readonly [number, number, number])[];

const slots = (perBar: number, held: number, pitches: readonly number[]): Notes =>
  Array.from({ length: perBar }, (_, i) => {
    const gap = BAR / perBar;

    return [(i * BAR) / perBar, gap * held, pitches[i % pitches.length] ?? 0] as const;
  });

const chords = (length: number, ...of: (readonly number[])[]): Notes =>
  of.flatMap((pitches, i) => pitches.map((pitch) => [i * length, length, pitch] as const));

/** What a bar of each part can be; some share notes, so that an edit leaves them ringing. */
const BARS: Record<PitchedPart, readonly Notes[]> = {
  chords: [
    chords(16, [60, 64]),
    chords(8, [60, 64], [60, 64]),
    chords(8, [60, 64], [62, 65]),
    chords(16, [62, 65]),
  ],
  arp: [
    slots(12, 1, [72, 76]),
    slots(24, 1, [72, 76, 79]),
    slots(32, 0.6, [72, 74]),
    slots(12, 0.6, [72, 77]),
  ],
  bass: [slots(4, 1, [36]), slots(2, 1, [36]), slots(2, 1, [38]), slots(1, 1, [36])],
};

type Bar = Readonly<Record<PitchedPart, number>>;

const below = (random: Random, n: number) => Math.floor(random() * n);

const barOf = (random: Random): Bar => ({
  chords: below(random, BARS.chords.length),
  arp: below(random, BARS.arp.length),
  bass: below(random, BARS.bass.length),
});

function sequenceOf(bars: readonly Bar[], parts: readonly PitchedPart[]): Sequence {
  const events = bars.flatMap((bar, index) =>
    parts.flatMap((part) => {
      const notes = BARS[part][bar[part]] ?? [];
      const moved = notes.map(([at, length, pitch]) => [index * BAR + at, length, pitch] as const);

      return handLoop(BAR, ...moved).events.map((e): NoteEvent => ({ ...e, part }));
    }),
  );

  return { events, length: stepCount(bars.length * BAR) };
}

interface Edit {
  readonly bars: readonly Bar[];
  readonly follow?: PositionMap;
}

/** A position map that sends each bar where `to` says, and no bar it gives null for. */
const following =
  (to: (bar: number) => number | null): PositionMap =>
  (at) => {
    const bar = to(Math.floor(at / BAR));

    return bar === null ? null : step(bar * BAR + (at % BAR));
  };

/** `bars` with `count` of them at `index` replaced by `put`; the tests' libraries lack `toSpliced`. */
function spliced(
  bars: readonly Bar[],
  index: number,
  count: number,
  ...put: Bar[]
): readonly Bar[] {
  return [...bars.slice(0, index), ...put, ...bars.slice(index + count)];
}

/** The loop set again, a bar rewritten, or bars swapped, inserted or removed. */
function editOf(random: Random, bars: readonly Bar[], parts: readonly PitchedPart[]): Edit {
  const i = below(random, bars.length);
  const bar = bars[i] ?? barOf(random);

  switch (below(random, 5)) {
    case 0: {
      const part = parts[below(random, parts.length)] ?? 'chords';
      const rewritten = { ...bar, [part]: below(random, BARS[part].length) };

      return { bars: spliced(bars, i, 1, rewritten) };
    }

    case 1: {
      const j = below(random, bars.length);
      const swapped = spliced(spliced(bars, i, 1, bars[j] ?? bar), j, 1, bar);

      return { bars: swapped, follow: following((b) => (b === i ? j : b === j ? i : b)) };
    }

    case 2:
      return {
        bars: spliced(bars, i, 0, barOf(random)),
        follow: following((b) => (b < i ? b : b + 1)),
      };
    case 3:
      if (bars.length === 1) return { bars };

      return {
        bars: spliced(bars, i, 1),
        follow: following((b) => (b === i ? null : b < i ? b : b - 1)),
      };
    default:
      return { bars };
  }
}

/** When an edit comes: anywhere up to `then`, or on a step or a note's start before it. */
function moment(random: Random, oracle: Oracle, now: number, then: number): number {
  const onStep = oracle.timeOf(oracle.stepAtOrAfter(now + 1e-6));
  const onNote = now > FIRST_STEP_AT ? oracle.noteAfter(now + 1e-6) : onStep;
  const landing = random() < 0.5 ? onStep : onNote;
  const off = [0, 1e-12, -1e-12][below(random, 3)] ?? 0;
  const anywhere = now + random() * (then - now);
  const time = random() < 0.4 && landing + off <= then ? landing + off : anywhere;

  return Math.max(time, FIRST_STEP_AT);
}

/** Plays random bars to `END`, with ticks under the lookahead apart and random edits. */
function playRandomly(seed: number) {
  const random = seededRandom(seed);
  const parts = PITCHED_PARTS.slice(0, 2 + below(random, 2));
  let bars: readonly Bar[] = Array.from({ length: 1 + below(random, 3) }, () => barOf(random));
  const { player, engine, at, tickAt } = started();
  const oracle = new Oracle(sequenceOf(bars, parts));
  let now = 10;

  player.play(sequenceOf(bars, parts), DEFAULT_TEMPO, NO_SWING);

  while (now < END) {
    const then = now + random() * 0.09;

    if (random() < 0.3 && then > FIRST_STEP_AT) {
      const time = moment(random, oracle, now, then);

      at(time);

      if (random() < 0.25) {
        const tempo = bpm(60 + below(random, 141));

        player.setTempo(tempo);
        oracle.changeTempo(time, tempo);
      } else {
        const edit = editOf(random, bars, parts);

        bars = edit.bars.slice(0, MOST_BARS);

        const loop = sequenceOf(bars, parts);

        player.setSequence(loop, { follow: edit.follow, swing: NO_SWING });
        oracle.edit(time, loop, { follow: edit.follow });
      }
    }

    now = then;
    tickAt(now);
  }

  return { parts, oracle, struck: engine.struck };
}

/** The first sample at which a part does not sound as the oracle has it. */
function firstWrong({ parts, oracle, struck }: ReturnType<typeof playRandomly>): string | null {
  const byPart = parts.map((part) => ({ part, notes: struck.filter((n) => n.channel === part) }));

  for (let time = 10; time < END - 0.1; time += 0.007) {
    for (const { part, notes } of byPart) {
      const expected = oracle.pitchesAt(time, part);
      const edge = [-MARGIN, MARGIN].some((by) => oracle.pitchesAt(time + by, part) !== expected);
      const heard = notes
        .filter((n) => n.time <= seconds(time) && seconds(time) < n.end)
        .map((n) => n.pitch)
        .sort((a, b) => a - b)
        .join();

      if (!edge && heard !== expected) {
        return `${part} at ${time.toFixed(4)}: ${heard} for ${expected}`;
      }
    }
  }

  return null;
}

describe('Player with random bars changing under it', () => {
  it('sounds each part as the oracle has it and strikes nothing twice, over 200 seeds', () => {
    const wrong = SEEDS.flatMap((seed) => {
      const played = playRandomly(seed);
      const found = firstWrong(played) ?? (doubles(played.struck).length > 0 ? 'twice' : null);

      return found === null ? [] : [`seed ${String(seed)} ${found}`];
    });

    expect(wrong.slice(0, 10)).toEqual([]);
    expect(wrong).toHaveLength(0);
  }, 60_000);
});
