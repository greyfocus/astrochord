import { describe, expect, it } from 'vitest';

import { resolveChord } from '$core/harmony';
import { midi, noteName } from '$core/theory';
import { METERS } from '$core/time';
import type { Meter } from '$core/time';
import { VOICING_STYLES, voiceProgression } from '$core/voicing';

import { PATTERN_IDS, pattern, playedBy } from '.';
import type { HitVoices, PatternId } from '.';

const SIZES = [3, 4, 5];

const voicingOf = (size: number): number[] => Array.from({ length: size }, (_, n) => n);

describe('playedBy', () => {
  const words: readonly [string, HitVoices, number[][]][] = [
    [
      'all',
      'all',
      [
        [0, 1, 2],
        [0, 1, 2, 3],
        [0, 1, 2, 3, 4],
      ],
    ],
    ['bass', 'bass', [[0], [0], [0]]],
    [
      'upper',
      'upper',
      [
        [1, 2],
        [1, 2, 3],
        [1, 2, 3, 4],
      ],
    ],
    [
      'outer',
      'outer',
      [
        [0, 2],
        [0, 3],
        [0, 4],
      ],
    ],
    ['inner', 'inner', [[1], [1, 2], [1, 2, 3]]],
    ['the second', { nth: 1 }, [[1], [1], [1]]],
    ['the top', { nth: -1 }, [[2], [3], [4]]],
    ['the fourth', { nth: 3 }, [[], [3], [3]]],
    ['the fourth from the top', { nth: -4 }, [[], [0], [1]]],
    ['the fifth, wrapping', { index: 4 }, [[1], [0], [4]]],
  ];

  it.each(words)('%s', (_name, voices, expected) => {
    expect(SIZES.map((size) => playedBy(voicingOf(size), voices))).toEqual(expected);
  });
});

/** What a rhythm does with a voicing: each hit's start, length and notes. */
function sounds(id: PatternId, meter: Meter, size: number): string {
  return pattern(id, meter)
    .hits.flatMap((hit) =>
      playedBy(voicingOf(size), hit.voices).map(
        (note) => `${String(hit.step)}:${String(hit.length)}:${String(note)}`,
      ),
    )
    .sort()
    .join();
}

describe.each(METERS)('the rhythms in %s', (meter) => {
  // Tied has Block's hits; it differs only in what the chords share.
  it.each(SIZES)('all but Tied differ with %i notes', (size) => {
    const ids = PATTERN_IDS.filter((id) => id !== 'tied');

    expect(new Set(ids.map((id) => sounds(id, meter, size))).size).toBe(ids.length);
  });

  it.each(SIZES)('each plays every one of %i notes', (size) => {
    for (const id of PATTERN_IDS) {
      const played = pattern(id, meter).hits.flatMap((hit) =>
        playedBy(voicingOf(size), hit.voices),
      );

      expect([...new Set(played)].sort(), id).toEqual(voicingOf(size));
    }
  });
});

const KEY = { tonic: noteName('C'), scale: 'major' } as const;
const RANGE = { low: midi(36), high: midi(96) };

describe.each(VOICING_STYLES)('voiced %s', (style) => {
  it.each([false, true])('every rhythm plays every note (sevenths: %s)', (seventh) => {
    const chords = [1, 5].map((degree) =>
      resolveChord(KEY, { degree: degree as 1 | 5, borrowed: false, seventh }),
    );
    const voicings = voiceProgression(chords, { style, voiceLeading: true, range: RANGE });

    for (const voicing of voicings) {
      for (const meter of METERS) {
        for (const id of PATTERN_IDS) {
          const played = pattern(id, meter).hits.flatMap((hit) => playedBy(voicing, hit.voices));

          expect(new Set(played), `${id} ${meter}`).toEqual(new Set(voicing));
        }
      }
    }
  });
});
