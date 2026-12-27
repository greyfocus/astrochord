import { describe, expect, it } from 'vitest';
import { BASS_RHYTHMS, DEFAULT_BASS, bassLine } from '$core/bass';
import { resolveChord } from '$core/harmony';
import { midi, noteName } from '$core/theory';
import { PATTERN_GROUPS, PATTERN_IDS } from '$core/rhythm';
import type { PatternId } from '$core/rhythm';
import { SEED_LIMIT, seededRandom } from '$core/random';
import { VOICING_STYLES } from '$core/voicing';
import { DEFAULT_PARTS } from './parts';
import { rollBassRhythm, rollChordPart, rollLineSeed, rollSeed } from './rolls';

const PAIR_COUNT = VOICING_STYLES.length * PATTERN_IDS.length;
const DRAWS_FEW = 100;
const DRAWS_MANY = 1000;
const DRAWS_SHARED = 3000;
/** A third, give or take. */
const SHARE = { low: 0.3, high: 0.37 };

const groupOf = (pattern: PatternId): string =>
  Object.entries(PATTERN_GROUPS).find(([, ids]) =>
    (ids as readonly PatternId[]).includes(pattern),
  )?.[0] ?? 'none';

describe('rollChordPart', () => {
  it('never returns the current pair', () => {
    const random = seededRandom(1);

    for (let i = 0; i < DRAWS_FEW; i += 1) {
      const rolled = rollChordPart(DEFAULT_PARTS.chords, random);

      expect(
        rolled.voicing === DEFAULT_PARTS.chords.voicing &&
          rolled.pattern === DEFAULT_PARTS.chords.pattern,
      ).toBe(false);
    }
  });

  it('reaches every other pair', () => {
    const random = seededRandom(1);
    const seen = new Set<string>();

    for (let i = 0; i < DRAWS_MANY; i += 1) {
      const rolled = rollChordPart(DEFAULT_PARTS.chords, random);

      seen.add(`${rolled.voicing}/${rolled.pattern}`);
    }

    expect(seen.size).toBe(PAIR_COUNT - 1);
  });

  it('never returns a non-default current pair either', () => {
    const current = { ...DEFAULT_PARTS.chords, voicing: 'spread', pattern: 'ballad' } as const;
    const random = seededRandom(4);

    for (let i = 0; i < DRAWS_FEW; i += 1) {
      const rolled = rollChordPart(current, random);

      expect(rolled.voicing === current.voicing && rolled.pattern === current.pattern).toBe(false);
    }
  });

  it('draws each group and each voicing about a third of the time', () => {
    const random = seededRandom(5);
    const counts = new Map<string, number>();
    const count = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
    let current = DEFAULT_PARTS.chords;

    for (let i = 0; i < DRAWS_SHARED; i += 1) {
      const rolled = rollChordPart(current, random);

      count(groupOf(rolled.pattern));
      count(rolled.voicing);
      current = { ...current, ...rolled };
    }

    for (const key of [...Object.keys(PATTERN_GROUPS), ...VOICING_STYLES]) {
      const share = (counts.get(key) ?? 0) / DRAWS_SHARED;

      expect(share, key).toBeGreaterThan(SHARE.low);
      expect(share, key).toBeLessThan(SHARE.high);
    }
  });

  it('changes only the voicing and the pattern', () => {
    expect(Object.keys(rollChordPart(DEFAULT_PARTS.chords, seededRandom(2))).sort()).toEqual([
      'pattern',
      'voicing',
    ]);
  });

  it('gives the same roll for the same seed', () => {
    expect(rollChordPart(DEFAULT_PARTS.chords, seededRandom(3))).toEqual(
      rollChordPart(DEFAULT_PARTS.chords, seededRandom(3)),
    );
  });
});

describe('rollSeed', () => {
  it('gives an integer in range other than the current seed', () => {
    const random = seededRandom(1);

    for (let i = 0; i < DRAWS_FEW; i += 1) {
      const seed = rollSeed(1, random);

      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(SEED_LIMIT);
      expect(seed).not.toBe(1);
    }
  });

  it('keeps a draw below the current seed as it is', () => {
    expect(rollSeed(5, () => 0)).toBe(0);
  });

  it('skips the current seed even when the draw lands on it', () => {
    expect(rollSeed(0, () => 0)).toBe(1);
  });

  it('reaches the top of the range and never leaves it', () => {
    const top = SEED_LIMIT - 1;

    expect(rollSeed(0, () => 1 - Number.EPSILON)).toBe(top);
    expect(rollSeed(top, () => 1 - Number.EPSILON)).toBe(top - 1);
  });
});

describe('rollBassRhythm', () => {
  it.each(BASS_RHYTHMS)('never returns %s again, and reaches the other four', (current) => {
    const random = seededRandom(1);
    const seen = new Set(Array.from({ length: DRAWS_FEW }, () => rollBassRhythm(current, random)));

    expect([...seen].sort()).toEqual(BASS_RHYTHMS.filter((r) => r !== current).sort());
  });
});

const ROLLS = 50;

/** The pitches of Em alone in C major, Outside notes off, in 3/4: only three lines exist. */
function lineOfEm(seed: number): string {
  const key = { tonic: noteName('C'), scale: 'major' } as const;
  const bars = bassLine({
    key,
    chords: [resolveChord(key, { degree: 3, borrowed: false, seventh: false })],
    meter: '3/4',
    settings: { ...DEFAULT_BASS, pattern: 'walking', outsideNotes: false },
    range: { low: midi(28), high: midi(84) },
    seed,
  });

  return bars
    .flat()
    .map((bass) => bass.note.pitch)
    .join();
}

describe('rollLineSeed', () => {
  const same = (current: number) => (seed: number) => lineOfEm(seed) === lineOfEm(current);

  it('changes the line every time, though only three exist', () => {
    const random = seededRandom(1);
    const lines = new Set<string>();
    let seed = 1;

    for (let i = 0; i < ROLLS; i += 1) {
      const next = rollLineSeed(seed, random, same(seed));

      expect(next).not.toBe(seed);
      expect(lineOfEm(next)).not.toBe(lineOfEm(seed));
      lines.add(lineOfEm(next));
      seed = next;
    }

    expect(lines.size).toBe(3);
  });

  it.each([0, 1 - Number.EPSILON])('returns when random always gives %f', (value) => {
    const seed = rollLineSeed(1, () => value, same(1));

    expect(lineOfEm(seed)).not.toBe(lineOfEm(1));
  });

  it('counts on from the drawn seed, wrapping and skipping the current one', () => {
    const top = SEED_LIMIT - 1;
    const tried: number[] = [];
    const seed = rollLineSeed(
      0,
      () => 1 - Number.EPSILON,
      (at) => {
        tried.push(at);

        return at === top;
      },
    );

    expect(seed).toBe(1);
    expect(tried).toEqual([top, 1]);
  });
});
