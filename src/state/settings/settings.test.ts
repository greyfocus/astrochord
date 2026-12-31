import { describe, expect, it } from 'vitest';
import { noteName, pitchClass } from '$core/theory';
import { DEFAULT_SETTINGS, keyOf } from './settings';

describe('DEFAULT_SETTINGS', () => {
  it('is C major triads in 4/4 at 96 BPM', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      tonic: 0,
      scale: 'major',
      meter: '4/4',
      tempo: 96,
      chordKind: 'triad',
      swing: 50,
    });
  });
});

describe('keyOf', () => {
  it('spells the tonic for the scale', () => {
    expect(keyOf({ ...DEFAULT_SETTINGS, tonic: pitchClass(noteName('Bb')) })).toEqual({
      tonic: noteName('Bb'),
      scale: 'major',
    });
    expect(
      keyOf({ ...DEFAULT_SETTINGS, tonic: pitchClass(noteName('G#')), scale: 'minor' }),
    ).toEqual({
      tonic: noteName('G#'),
      scale: 'minor',
    });
  });
});
