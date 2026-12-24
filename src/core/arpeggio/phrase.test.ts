import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';

import { bounce } from './orders';
import { inventPhrase } from './phrase';
import { inventRiff } from './riff';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const NOTES = [1, 2, 3, 8, 9, 16, 32];
const TONE_COUNTS = [3, 4];

const phraseOf = (seed: number, notes: number, bars: 1 | 2 | 4) =>
  inventPhrase(seededRandom(seed), notes, bars);

/** The four bars of a seed's longest phrase. */
function barsOf(seed: number, notes: number) {
  const phrase = phraseOf(seed, notes, 4);
  const bar = (n: number) => phrase.slice(n * notes, (n + 1) * notes);

  return { idea: bar(0), ending: bar(1), contrast: bar(2), again: bar(3) };
}

const moves = (positions: readonly number[]) =>
  positions.slice(1).map((position, i) => position - (positions[i] ?? 0));

/** Whether some place plays another tone among `count`. */
const heard = (one: readonly number[], other: readonly number[], count: number) =>
  one.some((position, i) => bounce(position, count) !== bounce(other[i] ?? 0, count));

describe('inventPhrase of one bar', () => {
  it('is the riff itself', () => {
    for (const seed of SEEDS) {
      for (const notes of NOTES) {
        expect(phraseOf(seed, notes, 1)).toEqual(inventRiff(seededRandom(seed), notes));
      }
    }
  });
});

describe.each(NOTES)('inventPhrase with %i notes a bar', (notes) => {
  const kept = Math.ceil(notes / 2);

  it('has a position for every note, and the shorter phrase begins the longer', () => {
    for (const seed of SEEDS) {
      const two = phraseOf(seed, notes, 2);
      const four = phraseOf(seed, notes, 4);

      expect(two).toHaveLength(notes * 2);
      expect(four).toHaveLength(notes * 4);
      expect(four.slice(0, two.length)).toEqual(two);
    }
  });

  it('opens with the riff and ends with the second bar again', () => {
    for (const seed of SEEDS) {
      const riff = inventRiff(seededRandom(seed), notes);
      const { idea, ending, again } = barsOf(seed, notes);

      expect(idea).toEqual(Array.from({ length: notes }, (_, i) => riff[i % riff.length]));
      expect(again).toEqual(ending);
    }
  });

  it('keeps the first half in the new ending and carries on by the riff’s moves', () => {
    const drawn = Math.min(notes - kept, 8);

    for (const seed of SEEDS) {
      const { idea, ending } = barsOf(seed, notes);
      const tail = ending.slice(kept);

      expect(ending.slice(0, kept)).toEqual(idea.slice(0, kept));
      expect(tail).toEqual(tail.map((_, i) => tail[i % drawn]));

      for (const move of moves(ending.slice(kept - 1, kept + drawn))) {
        expect(Math.abs(move)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('starts the contrast two tones up', () => {
    for (const seed of SEEDS) {
      expect(barsOf(seed, notes).contrast[0]).toBe(2);
    }
  });

  it.each(TONE_COUNTS)('can be heard to differ on %i tones', (count) => {
    for (const seed of SEEDS) {
      const { idea, ending, contrast } = barsOf(seed, notes);

      // One note has no second half, so its ending is the idea's.
      expect(heard(ending, idea, count)).toBe(notes > 1);
      expect(heard(contrast, idea, count)).toBe(true);
    }
  });

  it.runIf(notes > 1)('moves otherwise in the contrast than in the idea', () => {
    for (const seed of SEEDS) {
      const { idea, contrast } = barsOf(seed, notes);

      expect(moves(contrast)).not.toEqual(moves(idea));
    }
  });
});
