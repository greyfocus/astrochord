import { describe, expect, it } from 'vitest';

import { METERS, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { pattern, playedBy } from '.';
import type { HitVoices, PatternId } from '.';

/** A hit as the spec's table says it: its step counted from 1, its notes and its length. */
type Row = readonly [number, HitVoices, number];

const low = 'bass';
const rest = 'upper';
const second = { nth: 1 };
const top = { nth: -1 };

/** Cascade's fall: from the top, one note a step, each held for what is left of the fall. */
function fall(from: number, steps: number): Row[] {
  return [0, 1, 2, 3, 4].map((n): Row => [from + n, { nth: -1 - n }, steps - n]);
}

/** Build-up's entries: from the bottom, every second step, each held to the end of the bar. */
function entries(bar: number): Row[] {
  return [0, 1, 2, 3, 4].map((n): Row => [1 + 2 * n, { nth: n }, bar - 2 * n]);
}

const TABLE: Partial<Record<PatternId, Record<Meter, Row[]>>> = {
  rocking: {
    '4/4': [1, 3, 5, 7, 9, 11, 13, 15].map((s): Row => [s, s % 4 === 1 ? low : rest, 2]),
    '3/4': [1, 3, 5, 7, 9, 11].map((s): Row => [s, s % 4 === 1 ? low : rest, 2]),
    '6/8': [
      [1, low, 4],
      [5, rest, 2],
      [7, low, 4],
      [11, rest, 2],
    ],
  },
  'build-up': { '4/4': entries(16), '3/4': entries(12), '6/8': entries(12) },
  'outside-in': {
    '4/4': [
      [1, 'outer', 2],
      [3, 'inner', 4],
      [7, 'inner', 2],
      [9, 'outer', 2],
      [11, 'inner', 4],
      [15, 'inner', 2],
    ],
    '3/4': [
      [1, 'outer', 2],
      [3, 'inner', 4],
      [7, 'inner', 2],
      [9, 'outer', 2],
      [11, 'inner', 2],
    ],
    '6/8': [
      [1, 'outer', 2],
      [3, 'inner', 4],
      [7, 'outer', 2],
      [9, 'inner', 4],
    ],
  },
  dotted: {
    '4/4': [
      [1, low, 3],
      [4, top, 3],
      [7, 'inner', 3],
      [10, top, 3],
      [13, 'inner', 4],
    ],
    '3/4': [
      [1, low, 3],
      [4, top, 3],
      [7, 'inner', 3],
      [10, top, 3],
    ],
    '6/8': [
      [1, low, 4],
      [5, top, 4],
      [9, 'inner', 4],
    ],
  },
  anchor: {
    '4/4': [
      [1, low, 16],
      [4, top, 3],
      [7, 'inner', 4],
      [11, top, 4],
      [15, 'inner', 2],
    ],
    '3/4': [
      [1, low, 12],
      [4, top, 3],
      [7, 'inner', 4],
      [11, top, 2],
    ],
    '6/8': [
      [1, low, 12],
      [3, top, 2],
      [5, 'inner', 4],
      [9, top, 2],
      [11, 'inner', 2],
    ],
  },
  cascade: {
    '4/4': [...fall(1, 8), ...fall(9, 8)],
    '3/4': [...fall(1, 6), ...fall(7, 6)],
    '6/8': [...fall(1, 6), ...fall(7, 6)],
  },
  bounce: {
    '4/4': [
      [1, low, 2],
      [4, rest, 1],
      [7, low, 2],
      [10, rest, 1],
      [11, low, 2],
      [14, rest, 2],
    ],
    '3/4': [
      [1, low, 2],
      [4, rest, 1],
      [7, low, 2],
      [10, rest, 2],
    ],
    '6/8': [
      [1, low, 2],
      [4, rest, 1],
      [6, rest, 1],
      [7, low, 2],
      [10, rest, 1],
      [12, rest, 1],
    ],
  },
  'run-and-land': {
    '4/4': [
      [1, low, 2],
      [3, second, 1],
      [4, top, 3],
      [7, 'all', 8],
      [15, low, 2],
    ],
    '3/4': [
      [1, low, 2],
      [3, second, 1],
      [4, top, 3],
      [7, 'all', 4],
      [11, low, 2],
    ],
    '6/8': [
      [1, low, 2],
      [3, second, 2],
      [5, top, 2],
      [7, 'all', 4],
      [11, low, 2],
    ],
  },
};

const IDS = Object.keys(TABLE) as PatternId[];

const rows = (id: PatternId, meter: Meter): Row[] =>
  pattern(id, meter).hits.map((h) => [h.step + 1, h.voices, h.length]);

const loudness = (id: PatternId, meter: Meter): number[] =>
  pattern(id, meter).hits.map((h) => h.velocity);

/** The first strike at 0.8, and every later one at 0.65. */
const firstStruck = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => (i === 0 ? 0.8 : 0.65));

describe.each(IDS)('%s', (id) => {
  it.each(METERS)('plays the rows of the spec in %s', (meter) => {
    expect(rows(id, meter)).toEqual(TABLE[id]?.[meter]);
  });
});

describe('how hard the broken chords strike', () => {
  const PLAIN: readonly PatternId[] = [
    'build-up',
    'outside-in',
    'dotted',
    'anchor',
    'cascade',
    'bounce',
  ];

  it.each(PLAIN)('%s strikes its first hardest', (id) => {
    for (const meter of METERS) {
      expect(loudness(id, meter)).toEqual(firstStruck(pattern(id, meter).hits.length));
    }
  });

  it.each(METERS)("Rocking's later low notes are a little stronger in %s", (meter) => {
    const expected = pattern('rocking', meter).hits.map((h, i) => {
      if (i === 0) return 0.8;

      return h.voices === 'bass' ? 0.7 : 0.6;
    });

    expect(loudness('rocking', meter)).toEqual(expected);
  });

  it.each(METERS)('Run and land lands hardest in %s', (meter) => {
    expect(loudness('run-and-land', meter)).toEqual([0.7, 0.6, 0.6, 0.8, 0.6]);
  });
});

describe.each([3, 4])('with %i notes', (size) => {
  const voicing = Array.from({ length: size }, (_, n) => n);
  const heard = (id: PatternId, meter: Meter) =>
    pattern(id, meter).hits.filter((h) => playedBy(voicing, h.voices).length > 0);

  it.each(METERS)(
    'Build-up starts its last note by step 9 and holds all to the end of the bar in %s',
    (meter) => {
      const hits = heard('build-up', meter);

      expect(hits).toHaveLength(size);
      expect((hits.at(-1)?.step ?? 0) + 1).toBeLessThanOrEqual(9);

      for (const hit of hits) expect(hit.step + hit.length).toBe(stepsPerBar(meter));
    },
  );

  it.each(METERS)('Cascade holds each note to the next fall or the end of %s', (meter) => {
    const half = stepsPerBar(meter) / 2;

    for (const hit of heard('cascade', meter)) {
      expect(hit.step + hit.length).toBe(hit.step < half ? half : stepsPerBar(meter));
    }
  });
});
