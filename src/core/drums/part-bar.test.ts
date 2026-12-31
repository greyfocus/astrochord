import { describe, expect, it } from 'vitest';

import { METERS } from '$core/time';

import {
  DEFAULT_DRUMS,
  BEAT_IDS,
  DRUMS,
  MOST_DRUM_HITS,
  beatCells,
  beatInTriplets,
  hitsOf,
  inventedBar,
  partBar,
  writtenBar,
} from '.';
import type { BentDrum, Drum, DrumBar, DrumSettings } from '.';

const MARKS = { loud: 'X', normal: 'x', soft: 'o' } as const;

const marks = (bar: DrumBar, drum: Drum): string =>
  (bar.rows[drum] ?? []).map((strength) => (strength ? MARKS[strength] : '.')).join('');

const bent = (drum: Drum, hits: number, rotate = 0): BentDrum => ({ drum, hits, rotate });

const rock = (...bends: BentDrum[]): DrumSettings => ({ ...DEFAULT_DRUMS, bent: bends });

describe('the drums by default', () => {
  it('play the Rock beat, unbent, from seed 1', () => {
    expect(DEFAULT_DRUMS).toEqual({ beat: 'rock', seed: 1, bent: [] });
    expect(MOST_DRUM_HITS).toBe(16);
  });
});

describe('partBar', () => {
  it('is the written beat, or the invented one, while nothing is bent', () => {
    expect(partBar(rock(), '3/4')).toEqual(writtenBar('rock', '3/4'));
    expect(partBar({ beat: 'invent', seed: 9, bent: [] }, '6/8')).toEqual(inventedBar(9, '6/8'));
  });

  it('puts a Euclidean rhythm in place of a drum of the beat, loud on the beats', () => {
    const bar = partBar(rock(bent('kick', 5)), '4/4');

    expect(marks(bar, 'kick')).toBe('X...X..x..x..x..');
    expect(marks(bar, 'snare')).toBe(marks(writtenBar('rock', '4/4'), 'snare'));
  });

  it('adds a drum the beat does not use', () => {
    expect(marks(partBar(rock(bent('clap', 2)), '4/4'), 'clap')).toBe('X.......X.......');
  });

  it('takes a drum out for None', () => {
    expect(partBar(rock(bent('snare', 0)), '4/4').rows).not.toHaveProperty('snare');
  });

  it.each([
    [1, 'X...............'],
    [15, 'X.xxXxxxXxxxXxxx'],
    [16, 'XxxxXxxxXxxxXxxx'],
  ])('spreads %i hits of 16', (hits, expected) => {
    expect(marks(partBar(rock(bent('kick', hits)), '4/4'), 'kick')).toBe(expected);
  });

  it('moves the hits later, round the bar', () => {
    expect(marks(partBar(rock(bent('kick', 1, 3)), '4/4'), 'kick')).toBe('...x............');
    expect(marks(partBar(rock(bent('kick', 1, 15)), '3/4'), 'kick')).toBe('...x........');
  });

  it('fits kept values to a shorter bar, and gives them back in a longer one', () => {
    const settings = rock(bent('kick', 16, 13));

    expect(marks(partBar(settings, '3/4'), 'kick')).toBe('XxxxXxxxXxxx');
    expect(marks(partBar(settings, '4/4'), 'kick')).toBe('XxxxXxxxXxxxXxxx');
    expect(settings.bent).toEqual([bent('kick', 16, 13)]);
  });

  it('bends a triplet beat on its own cells', () => {
    const settings: DrumSettings = { ...rock(bent('kick', 4)), beat: 'shuffle' };

    expect(partBar(settings, '4/4').cells).toBe(12);
    expect(marks(partBar(settings, '4/4'), 'kick')).toBe('X..X..X..X..');
  });

  it('lets an open hat silence the closed hats it meets', () => {
    const hits = hitsOf(partBar(rock(bent('open', 4)), '4/4'), '4/4');
    const starts = (drum: Drum) => hits.filter((hit) => hit.drum === drum).map((hit) => hit.start);

    expect(starts('open')).toEqual([0, 4, 8, 12]);
    expect(starts('closed')).toEqual([2, 6, 10, 14]);
  });

  it('keeps the beat’s cells with every drum at None', () => {
    const settings: DrumSettings = {
      ...rock(...DRUMS.map((drum) => bent(drum, 0))),
      beat: 'shuffle',
    };

    expect(partBar(settings, '4/4')).toEqual({ cells: 12, rows: {} });
  });
});

describe('beatCells', () => {
  it('is the beat’s own grid, bent or not', () => {
    expect(beatCells(rock(), '4/4')).toBe(16);
    expect(beatCells({ ...rock(bent('kick', 3)), beat: 'swing-ride' }, '3/4')).toBe(9);
    expect(beatCells({ ...rock(), beat: 'invent' }, '6/8')).toBe(12);
  });
});

describe('beatInTriplets', () => {
  it('is true for Shuffle and Swing ride in 4/4 and 3/4 alone', () => {
    const triplets = METERS.flatMap((meter) =>
      BEAT_IDS.filter((beat) => beatInTriplets({ ...DEFAULT_DRUMS, beat }, meter)).map(
        (beat) => `${beat} ${meter}`,
      ),
    );

    expect(triplets).toEqual(['shuffle 4/4', 'swing-ride 4/4', 'shuffle 3/4', 'swing-ride 3/4']);
  });
});
