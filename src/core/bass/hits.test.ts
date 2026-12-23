import { describe, expect, test } from 'vitest';

import { METERS, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { bassHits } from './hits';
import type { SteadyPattern } from './hits';
import { BASS_RHYTHMS } from './types';
import type { BassRhythm } from './types';

const PATTERNS: readonly SteadyPattern[] = ['root', 'root-fifth', 'octaves'];
const TONES = { root: 'R', fifth: 'F', octave: 'O' };

function written(pattern: SteadyPattern, rhythm: BassRhythm, meter: Meter): string {
  return bassHits(pattern, rhythm, meter)
    .map((hit) => `${String(hit.step)}+${String(hit.length)}${TONES[hit.tone]}`)
    .join(' ');
}

type Table = Record<SteadyPattern, Record<Meter, Record<BassRhythm, string>>>;

// Steps count from 0; R is the root, F the fifth, O the octave.
const EXPECTED: Table = {
  root: {
    '4/4': {
      held: '0+16R',
      beat: '0+4R 4+4R 8+4R 12+4R',
      eighths: '0+2R 2+2R 4+2R 6+2R 8+2R 10+2R 12+2R 14+2R',
      offbeat: '2+2R 6+2R 10+2R 14+2R',
      push: '0+6R 6+6R 12+4R',
    },
    '3/4': {
      held: '0+12R',
      beat: '0+4R 4+4R 8+4R',
      eighths: '0+2R 2+2R 4+2R 6+2R 8+2R 10+2R',
      offbeat: '2+2R 6+2R 10+2R',
      push: '0+6R 6+6R',
    },
    '6/8': {
      held: '0+12R',
      beat: '0+6R 6+6R',
      eighths: '0+2R 2+2R 4+2R 6+2R 8+2R 10+2R',
      offbeat: '2+2R 4+2R 8+2R 10+2R',
      push: '0+4R 4+4R 8+4R',
    },
  },
  'root-fifth': {
    '4/4': {
      held: '0+8R 8+8F',
      beat: '0+4R 4+4R 8+4F 12+4F',
      eighths: '0+2R 2+2R 4+2R 6+2R 8+2F 10+2F 12+2F 14+2F',
      offbeat: '2+2R 6+2R 10+2F 14+2F',
      push: '0+6R 6+6R 12+4F',
    },
    '3/4': {
      held: '0+8R 8+4F',
      beat: '0+4R 4+4R 8+4F',
      eighths: '0+2R 2+2R 4+2R 6+2R 8+2F 10+2F',
      offbeat: '2+2R 6+2R 10+2F',
      push: '0+6R 6+6F',
    },
    '6/8': {
      held: '0+10R 10+2F',
      beat: '0+6R 6+6F',
      eighths: '0+2R 2+2R 4+2R 6+2F 8+2F 10+2F',
      offbeat: '2+2R 4+2R 8+2F 10+2F',
      push: '0+4R 4+4R 8+4F',
    },
  },
  octaves: {
    '4/4': {
      held: '0+8R 8+8O',
      beat: '0+4R 4+4O 8+4R 12+4O',
      eighths: '0+2R 2+2O 4+2R 6+2O 8+2R 10+2O 12+2R 14+2O',
      offbeat: '2+2R 6+2O 10+2R 14+2O',
      push: '0+6R 6+6O 12+4R',
    },
    '3/4': {
      held: '0+8R 8+4O',
      beat: '0+4R 4+4O 8+4R',
      eighths: '0+2R 2+2O 4+2R 6+2O 8+2R 10+2O',
      offbeat: '2+2R 6+2O 10+2R',
      push: '0+6R 6+6O',
    },
    '6/8': {
      held: '0+10R 10+2O',
      beat: '0+6R 6+6O',
      eighths: '0+2R 2+2O 4+2R 6+2O 8+2R 10+2O',
      offbeat: '2+2R 4+2O 8+2R 10+2O',
      push: '0+4R 4+4O 8+4R',
    },
  },
};

const BARS = PATTERNS.flatMap((pattern) => METERS.map((meter) => ({ pattern, meter })));

const ROWS = BARS.flatMap((bar) => BASS_RHYTHMS.map((rhythm) => ({ ...bar, rhythm })));

describe('bassHits', () => {
  test.each(ROWS)('$pattern, $rhythm in $meter', ({ pattern, rhythm, meter }) => {
    expect(written(pattern, rhythm, meter)).toBe(EXPECTED[pattern][meter][rhythm]);
  });

  test('Push in 3/4 plays the fifth on its second hit', () => {
    expect(written('root-fifth', 'push', '3/4')).toBe('0+6R 6+6F');
  });

  test('Held splits for two notes', () => {
    expect(written('root-fifth', 'held', '4/4')).toBe('0+8R 8+8F');
    expect(written('root-fifth', 'held', '3/4')).toBe('0+8R 8+4F');
    expect(written('root-fifth', 'held', '6/8')).toBe('0+10R 10+2F');
  });

  test.each(BARS)('no two rhythms give the same line ($pattern, $meter)', ({ pattern, meter }) => {
    const lines = BASS_RHYTHMS.map((rhythm) => written(pattern, rhythm, meter));

    expect(new Set(lines).size).toBe(BASS_RHYTHMS.length);
  });

  test('no note reaches past the next one or the bar', () => {
    for (const { pattern, rhythm, meter } of ROWS) {
      const hits = bassHits(pattern, rhythm, meter);

      hits.forEach((hit, index) => {
        const limit = hits[index + 1]?.step ?? stepsPerBar(meter);

        expect(hit.step + hit.length).toBeLessThanOrEqual(limit);
      });
    }
  });
});
