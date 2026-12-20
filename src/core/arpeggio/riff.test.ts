import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';

import { inventRiff, riffTone } from './riff';

const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe('inventRiff', () => {
  it('starts at 0 and moves by at most two', () => {
    for (const seed of seeds) {
      const riff = inventRiff(seededRandom(seed), 16);

      expect(riff[0]).toBe(0);

      for (let i = 1; i < riff.length; i++) {
        expect(Math.abs((riff[i] ?? 0) - (riff[i - 1] ?? 0))).toBeLessThanOrEqual(2);
      }
    }
  });

  it.each([16, 8, 12])('has a length of 4, 6 or 8 that divides %i notes', (notes) => {
    for (const seed of seeds) {
      const { length } = inventRiff(seededRandom(seed), notes);

      expect([4, 6, 8]).toContain(length);
      expect(notes % length).toBe(0);
    }
  });

  it('still has a length of 4, 6 or 8 for 3 notes, which no length divides', () => {
    for (const seed of seeds) {
      expect([4, 6, 8]).toContain(inventRiff(seededRandom(seed), 3).length);
    }
  });

  it('gives the shorter riff as a prefix of the longer one for one seed', () => {
    for (const seed of seeds) {
      const short = inventRiff(seededRandom(seed), 4);
      const long = inventRiff(seededRandom(seed), 8);

      expect(long.slice(0, short.length)).toEqual(short);
    }
  });

  it('repeats for the same seed and differs between seeds', () => {
    const riffs = Array.from({ length: 20 }, (_, i) => inventRiff(seededRandom(i + 1), 16));

    expect(inventRiff(seededRandom(7), 16)).toEqual(riffs[6]);
    expect(new Set(riffs.map((r) => r.join())).size).toBeGreaterThan(1);
  });
});

describe('riffTone', () => {
  const play = (riff: readonly number[], count: number, notes: number): number[] =>
    Array.from({ length: notes }, (_, note) => riffTone(riff, count, note));

  it('reflects off the highest tone and repeats', () => {
    expect(play([0, 1, 2, 3], 3, 8)).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
  });

  it('reflects off the lowest tone', () => {
    expect(play([0, -1], 3, 4)).toEqual([0, 1, 0, 1]);
  });

  it('plays tone 0 with one tone', () => {
    expect(play([0, 2, -1, 3], 1, 4)).toEqual([0, 0, 0, 0]);
  });

  it('plays tone 0 for an empty riff', () => {
    expect(play([], 4, 3)).toEqual([0, 0, 0]);
  });
});
