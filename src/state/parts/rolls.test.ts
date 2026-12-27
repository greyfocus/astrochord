import { describe, expect, it } from 'vitest';
import { BASS_RHYTHMS, DEFAULT_BASS, bassLine } from '$core/bass';
import { resolveChord } from '$core/harmony';
import { midi, noteName } from '$core/theory';
import { PATTERN_GROUPS, PATTERN_IDS, pattern, sameInvention } from '$core/rhythm';
import type { PatternId } from '$core/rhythm';
import { SEED_LIMIT, seededRandom } from '$core/random';
import { METERS } from '$core/time';
import { VOICING_STYLES } from '$core/voicing';
import { DEFAULT_PARTS } from './parts';
import { rollBassRhythm, rollChordPart, rollInvention, rollLineSeed, rollSeed } from './rolls';

const PAIR_COUNT = VOICING_STYLES.length * PATTERN_IDS.length;
const DRAWS_FEW = 100;
const DRAWS_MANY = 1000;
const DRAWS_SHARED = 3000;
/** A third, give or take. */
const SHARE = { low: 0.3, high: 0.37 };
const INVENTIONS = 300;

const groupOf = (pattern: PatternId): string =>
  Object.entries(PATTERN_GROUPS).find(([, ids]) =>
    (ids as readonly PatternId[]).includes(pattern),
  )?.[0] ?? 'none';

describe('rollChordPart', () => {
  it('never returns the current pair', () => {
    const random = seededRandom(1);

    for (let i = 0; i < DRAWS_FEW; i += 1) {
      const rolled = rollChordPart(DEFAULT_PARTS.chords, random, '4/4');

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
      const rolled = rollChordPart(DEFAULT_PARTS.chords, random, '4/4');

      const { voicing, pattern } = { ...DEFAULT_PARTS.chords, ...rolled };

      seen.add(`${voicing}/${pattern}`);
    }

    expect(seen.size).toBe(PAIR_COUNT - 1);
  });

  it('never returns a non-default current pair either', () => {
    const current = { ...DEFAULT_PARTS.chords, voicing: 'spread', pattern: 'ballad' } as const;
    const random = seededRandom(4);

    for (let i = 0; i < DRAWS_FEW; i += 1) {
      const rolled = rollChordPart(current, random, '4/4');

      expect(rolled.voicing === current.voicing && rolled.pattern === current.pattern).toBe(false);
    }
  });

  it('draws each group and each voicing about a third of the time', () => {
    const random = seededRandom(5);
    const counts = new Map<string, number>();
    const count = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
    let current = DEFAULT_PARTS.chords;

    for (let i = 0; i < DRAWS_SHARED; i += 1) {
      const rolled = rollChordPart(current, random, '4/4');

      current = { ...current, ...rolled };
      count(groupOf(current.pattern));
      count(current.voicing);
    }

    for (const key of [...Object.keys(PATTERN_GROUPS), ...VOICING_STYLES]) {
      const share = (counts.get(key) ?? 0) / DRAWS_SHARED;

      expect(share, key).toBeGreaterThan(SHARE.low);
      expect(share, key).toBeLessThan(SHARE.high);
    }
  });

  it('changes only the voicing and the pattern', () => {
    const random = seededRandom(2);

    for (let i = 0; i < DRAWS_MANY; i += 1) {
      const rolled = rollChordPart(DEFAULT_PARTS.chords, random, '4/4');
      const seeded = rolled.pattern === 'invent' ? ['seed'] : [];

      expect(Object.keys(rolled).sort()).toEqual(['pattern', ...seeded, 'voicing'].sort());
    }
  });

  it('draws a new seed on landing on Invent from another rhythm', () => {
    const current = { ...DEFAULT_PARTS.chords, pattern: 'block' } as const;
    const random = seededRandom(7);
    let landed = 0;

    for (let i = 0; i < DRAWS_MANY; i += 1) {
      const rolled = rollChordPart(current, random, '4/4');

      if (rolled.pattern !== 'invent') continue;

      landed += 1;
      expect(rolled.seed).toBeDefined();
      expect(rolled.seed).not.toBe(current.seed);
    }

    expect(landed).toBeGreaterThan(0);
  });

  it('draws a new seed on landing on Invent, and from Invent to Invent changes the pattern', () => {
    const current = { ...DEFAULT_PARTS.chords, pattern: 'invent' } as const;
    const random = seededRandom(6);
    let stayed = 0;

    for (let i = 0; i < DRAWS_MANY; i += 1) {
      const rolled = rollChordPart(current, random, '3/4');

      if (rolled.pattern !== 'invent') continue;

      stayed += 1;
      expect(pattern('invent', '3/4', rolled.seed)).not.toEqual(
        pattern('invent', '3/4', current.seed),
      );
    }

    expect(stayed).toBeGreaterThan(0);
  });

  it('gives the same roll for the same seed', () => {
    expect(rollChordPart(DEFAULT_PARTS.chords, seededRandom(3), '4/4')).toEqual(
      rollChordPart(DEFAULT_PARTS.chords, seededRandom(3), '4/4'),
    );
  });
});

describe.each(METERS)('rollInvention in %s', (meter) => {
  const now = pattern('invent', meter);

  it('always differs from the current pattern', () => {
    const random = seededRandom(1);

    for (let i = 0; i < INVENTIONS; i += 1) {
      const { seed } = rollInvention(DEFAULT_PARTS.chords, random, meter);

      expect(pattern('invent', meter, seed)).not.toEqual(now);
    }
  });

  it('differs even when random always gives 0', () => {
    let settings = DEFAULT_PARTS.chords;

    for (let i = 0; i < INVENTIONS; i += 1) {
      const rolled = rollInvention(settings, () => 0, meter);

      expect(pattern('invent', meter, rolled.seed)).not.toEqual(
        pattern('invent', meter, settings.seed),
      );
      settings = { ...settings, ...rolled };
    }
  });
});

/** A seed pair alike in 4/4 and not in 6/8, searched for by comparing what each draws. */
function alikeInFourFourOnly(): readonly [number, number] {
  const seen = new Map<string, number[]>();

  for (let seed = 0; ; seed += 1) {
    const four = JSON.stringify(pattern('invent', '4/4', seed).hits);
    const earlier = seen.get(four) ?? [];
    const other = earlier.find((each) => !sameInvention(each, seed, '6/8'));

    if (other !== undefined) return [other, seed];

    seen.set(four, [...earlier, seed]);
  }
}

describe('rollInvention and the meter', () => {
  it('tells seeds apart by the meter given', () => {
    const [current, next] = alikeInFourFourOnly();
    const settings = { ...DEFAULT_PARTS.chords, seed: current };
    // The draw that lands on `next`: a seed above the current one is counted past it.
    const random = () => (next - 1 + 0.5) / (SEED_LIMIT - 1);

    expect(rollInvention(settings, random, '6/8').seed).toBe(next);
    expect(rollInvention(settings, random, '4/4').seed).not.toBe(next);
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
