import { describe, expect, it } from 'vitest';

import { METERS, beatLength, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { CHORD_SEED, PATTERN_IDS, pattern, playedBy, sameInvention } from '.';
import type { Hit, HitVoices, Pattern } from '.';

const SEEDS = 2000;
const SIZES = [3, 4, 5];

const invented = (meter: Meter, seed: number) => pattern('invent', meter, seed).hits;

const voicingOf = (size: number): number[] => Array.from({ length: size }, (_, n) => n);

/** The notes a hit plays of a voicing of this size, as one string. */
const notesOf = (voices: HitVoices, size: number) => playedBy(voicingOf(size), voices).join();

/** What a rhythm does with a voicing: each hit's start, length and notes. */
function sounds(hits: Pattern['hits'], size: number): string {
  return hits
    .flatMap((hit) =>
      playedBy(voicingOf(size), hit.voices).map(
        (note) => `${String(hit.step)}:${String(hit.length)}:${String(note)}`,
      ),
    )
    .sort()
    .join();
}

const isOne = (hit: Hit) =>
  SIZES.every((size) => playedBy(voicingOf(size), hit.voices).length === 1);
const isSeveral = (hit: Hit) =>
  SIZES.every((size) => playedBy(voicingOf(size), hit.voices).length > 1);

/** Where the next hit starts, or the bar ends. */
const following = (hits: readonly Hit[], i: number, meter: Meter): number =>
  hits[i + 1]?.step ?? stepsPerBar(meter);

describe.each(METERS)('Invent in %s', (meter) => {
  const patterns = Array.from({ length: SEEDS }, (_, seed) => invented(meter, seed));
  const bar = stepsPerBar(meter);
  const beat = beatLength(meter);

  /** The seeds whose pattern breaks the rule. */
  const breaking = (rule: (hits: readonly Hit[]) => boolean): number[] =>
    patterns.flatMap((hits, seed) => (rule(hits) ? [] : [seed]));

  it('has 5 to 8 strikes in 4/4 and 4 to 6 otherwise', () => {
    const counts = new Set(patterns.map((hits) => hits.length));

    expect([...counts].sort()).toEqual(meter === '4/4' ? [5, 6, 7, 8] : [4, 5, 6]);
  });

  it('plays low, second, top, rest or outer', () => {
    const words = new Set(patterns.flat().map((hit) => JSON.stringify(hit.voices)));
    const allowed: readonly HitVoices[] = ['bass', { nth: 1 }, { nth: -1 }, 'upper', 'outer'];

    expect([...words].sort()).toEqual(allowed.map((voices) => JSON.stringify(voices)).sort());
  });

  it('lasts each strike to the next one or the bar line, but for a cut strike of several', () => {
    expect(
      breaking((hits) =>
        hits.every((hit, i) => {
          const room = following(hits, i, meter) - hit.step;

          return hit.length === room || (isSeveral(hit) && room > 2 && hit.length <= 2);
        }),
      ),
    ).toEqual([]);
  });

  it('cuts some strikes and leaves others whole', () => {
    const several = patterns.flatMap((hits) =>
      hits.map((hit, i) => ({ hit, room: following(hits, i, meter) - hit.step })),
    );
    const roomy = several.filter(({ hit, room }) => isSeveral(hit) && room > 2);

    expect(new Set(roomy.map(({ hit, room }) => (hit.length === room ? 0 : hit.length)))).toEqual(
      new Set([0, 1, 2]),
    );
  });

  it('holds no strike over 6 steps', () => {
    expect(breaking((hits) => hits.every((hit) => hit.length <= 6))).toEqual([]);
  });

  it('starts on step 1 with low or outer', () => {
    expect(
      breaking(
        (hits) => hits[0]?.step === 0 && (hits[0].voices === 'bass' || hits[0].voices === 'outer'),
      ),
    ).toEqual([]);
  });

  it('is syncopated', () => {
    expect(
      breaking((hits) =>
        hits.some((hit) => {
          const next = (Math.floor(hit.step / beat) + 1) * beat;

          return hit.step % beat !== 0 && next < bar && hit.step + hit.length > next;
        }),
      ),
    ).toEqual([]);
  });

  it('puts more than half of the later starts on eighth notes', () => {
    const later = patterns.flatMap((hits) => hits.slice(1));
    const onEighths = later.filter((hit) => hit.step % 2 === 0);

    expect(onEighths.length / later.length).toBeGreaterThan(0.5);
  });

  it('has no more than two gaps of one step in a row', () => {
    expect(
      breaking((hits) => {
        const gaps = hits.slice(1).map((hit, i) => hit.step - (hits[i]?.step ?? 0));

        return gaps.every((gap, i) => gap > 1 || gaps[i + 1] !== 1 || gaps[i + 2] !== 1);
      }),
    ).toEqual([]);
  });

  it('has a strike of one note and one of several', () => {
    expect(breaking((hits) => hits.some(isOne) && hits.some(isSeveral))).toEqual([]);
  });

  it.each(SIZES)('never plays the same notes twice running, with %i notes', (size) => {
    expect(
      breaking((hits) =>
        hits.every((hit, i) => {
          const before = hits[i - 1];

          return before === undefined || notesOf(hit.voices, size) !== notesOf(before.voices, size);
        }),
      ),
    ).toEqual([]);
  });

  it.each(SIZES)('is none of the written rhythms with %i notes', (size) => {
    const written = new Set(
      PATTERN_IDS.filter((id) => id !== 'invent').map((id) =>
        sounds(pattern(id, meter).hits, size),
      ),
    );

    expect(breaking((hits) => !written.has(sounds(hits, size)))).toEqual([]);
  });

  it('has rest among its strikes, so plays every note', () => {
    expect(breaking((hits) => hits.some((hit) => hit.voices === 'upper'))).toEqual([]);
  });

  it('strikes the first hardest, then harder on a beat than off it', () => {
    expect(
      breaking((hits) =>
        hits.every((hit, i) => {
          if (i === 0) return hit.velocity === 0.8;

          return hit.velocity === (hit.step % beat === 0 ? 0.7 : 0.6);
        }),
      ),
    ).toEqual([]);
  });

  it('gives at least 90 patterns from 100 seeds', () => {
    const drawn = new Set(patterns.slice(0, 100).map((hits) => JSON.stringify(hits)));

    expect(drawn.size).toBeGreaterThanOrEqual(90);
  });

  it('gives the same pattern for the same seed', () => {
    expect(invented(meter, 7)).toEqual(patterns[7]);
    expect(sameInvention(7, 7, meter)).toBe(true);
    expect(sameInvention(7, 8, meter)).toBe(false);
  });
});

describe('the Invent pattern', () => {
  it('is named Invent and draws from the default seed when none is given', () => {
    expect(pattern('invent', '4/4').name).toBe('Invent');
    expect(pattern('invent', '4/4')).toEqual(pattern('invent', '4/4', CHORD_SEED));
  });

  it('draws each time signature its own', () => {
    expect(invented('3/4', 1)).not.toEqual(invented('6/8', 1));
  });
});
