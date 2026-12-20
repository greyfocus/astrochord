import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';

import { ARP_MODES } from './types';
import { toneIndex } from './modes';
import { inventRiff } from './riff';

const NOTES_PER_BAR = 16;

function sources(random: () => number, seed = 1) {
  return { random, riff: inventRiff(seededRandom(seed), NOTES_PER_BAR) };
}

function run(mode: (typeof ARP_MODES)[number], tones: number, notes: number): readonly number[] {
  const from = sources(() => 0);

  return Array.from({ length: notes }, (_, note) => toneIndex(mode, tones, note, from));
}

function expectWithin(mode: (typeof ARP_MODES)[number], tones: number, riffSeed: number): void {
  const from = sources(seededRandom(tones), riffSeed);
  const label = `${mode} with ${String(tones)} tones, riff seed ${String(riffSeed)}`;

  for (let note = 0; note < 24; note++) {
    const index = toneIndex(mode, tones, note, from);

    expect(index, label).toBeGreaterThanOrEqual(0);
    expect(index, label).toBeLessThan(tones);
  }
}

describe('toneIndex', () => {
  it.each([
    ['down-up', [3, 2, 1, 0, 1, 2]],
    ['up-down-ends', [0, 1, 2, 3, 3, 2, 1, 0]],
    ['converge', [0, 3, 1, 2]],
    ['diverge', [2, 1, 3, 0]],
    ['pinky', [0, 3, 1, 3, 2, 3]],
    ['pairs', [0, 1, 1, 2, 2, 3, 3, 0]],
    ['stairs', [0, 1, 2, 1, 2, 3, 2, 3, 0, 3, 0, 1]],
    ['threes', [0, 1, 2, 0, 1, 2, 0, 1]],
  ] as const)('runs the %s order', (mode, cycle) => {
    expect(run(mode, 4, cycle.length)).toEqual(cycle);
  });

  it('stays within the tones in every mode', () => {
    for (const mode of ARP_MODES) {
      for (let tones = 1; tones <= 6; tones++) {
        for (let riffSeed = 1; riffSeed <= 10; riffSeed++) {
          expectWithin(mode, tones, riffSeed);
        }
      }
    }
  });

  it('goes up', () => {
    expect(run('up', 3, 8)).toEqual([0, 1, 2, 0, 1, 2, 0, 1]);
  });

  it('goes down', () => {
    expect(run('down', 3, 8)).toEqual([2, 1, 0, 2, 1, 0, 2, 1]);
  });

  it('goes up and down without repeating the ends', () => {
    expect(run('up-down', 3, 8)).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
    expect(run('up-down', 6, 12)).toEqual([0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 1]);
    expect(run('up-down', 1, 3)).toEqual([0, 0, 0]);
  });

  it('plays the Alberti pattern on the lowest three tones', () => {
    expect(run('alberti', 3, 8)).toEqual([0, 2, 1, 2, 0, 2, 1, 2]);
    expect(run('alberti', 6, 4)).toEqual([0, 2, 1, 2]);
  });

  it('plays the root between the other tones for pedal', () => {
    expect(run('pedal', 3, 8)).toEqual([0, 1, 0, 2, 0, 1, 0, 2]);
    expect(run('pedal', 4, 8)).toEqual([0, 1, 0, 2, 0, 3, 0, 1]);
    expect(run('pedal', 1, 4)).toEqual([0, 0, 0, 0]);
  });

  it('skips a tone for skip', () => {
    expect(run('skip', 3, 8)).toEqual([0, 2, 1, 0, 2, 1, 0, 2]);
    expect(run('skip', 6, 8)).toEqual([0, 2, 1, 3, 2, 4, 3, 5]);
  });

  it('draws from the generator for random', () => {
    expect(run('random', 3, 4)).toEqual([0, 0, 0, 0]);
    expect(
      toneIndex(
        'random',
        4,
        0,
        sources(() => 0.99),
      ),
    ).toBe(3);

    const from = sources(seededRandom(5));
    const drawn = Array.from({ length: 30 }, (_, note) => toneIndex('random', 3, note, from));

    expect(drawn.every((i) => i >= 0 && i < 3)).toBe(true);
    expect(new Set(drawn).size).toBeGreaterThan(1);
  });

  it('plays the riff for invent, starting on the lowest tone', () => {
    const played = run('invent', 4, 16);

    expect(played[0]).toBe(0);
    expect(played.slice(0, 8)).toEqual(played.slice(8));
  });
});
