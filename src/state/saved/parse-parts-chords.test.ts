import { describe, expect, it } from 'vitest';

import { CHORD_SEED } from '$core/rhythm';

import { parseParts } from './parse-parts';

const CHORDS = { on: false, voicing: 'open', voiceLeading: true, pattern: 'push', sound: 'pluck' };

const parsed = (chords: object) => parseParts({ chords }).chords;

describe('parseParts and the chord part’s later fields', () => {
  it('loads a chord part from before them unchanged, with Strum off and the default seed', () => {
    expect(parsed(CHORDS)).toEqual({ ...CHORDS, strum: 'off', seed: CHORD_SEED });
  });

  it.each(['off', 'fast', 'slow'])('keeps the saved strum %s', (strum) => {
    expect(parsed({ ...CHORDS, strum }).strum).toBe(strum);
  });

  it.each(['medium', true])('loads a strum of %j as Off and keeps the other fields', (strum) => {
    expect(parsed({ ...CHORDS, strum })).toEqual({ ...CHORDS, strum: 'off', seed: CHORD_SEED });
  });
});
