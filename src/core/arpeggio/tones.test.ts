import { describe, expect, it } from 'vitest';

import { midi } from '$core/theory';
import type { MidiRange, ScaleChord } from '$core/theory';

import { chordAt } from './arp-fixtures';
import { arpTones, toneAt } from './tones';

const range: MidiRange = { low: midi(48), high: midi(96) };

function pitches(chord: ScaleChord, octaves: 1 | 2 | 3): readonly number[] {
  return arpTones(chord, octaves, range).map((n) => n.pitch);
}

describe('arpTones', () => {
  const c = chordAt('C', 'triad', 1);

  it('starts an octave above the close voicing', () => {
    expect(pitches(c, 1)).toEqual([72, 76, 79]);
  });

  it('repeats the tones an octave higher for each octave', () => {
    expect(pitches(c, 2)).toEqual([72, 76, 79, 84, 88, 91]);
  });

  it('moves down an octave when three octaves reach too high', () => {
    expect(pitches(c, 3)).toEqual([60, 64, 67, 72, 76, 79, 84, 88, 91]);
  });

  it('fits three octaves of a seventh chord from 60 to 95', () => {
    const tones = pitches(chordAt('C', 'seventh', 1), 3);

    expect(Math.min(...tones)).toBe(60);
    expect(Math.max(...tones)).toBe(95);
  });

  it('drops the top octaves when the range is too small for all', () => {
    const narrow: MidiRange = { low: midi(72), high: midi(95) };

    expect(arpTones(c, 3, narrow).map((n) => n.pitch)).toEqual([72, 76, 79, 84, 88, 91]);
  });

  it('moves up an octave when the range starts above the tones', () => {
    const high: MidiRange = { low: midi(84), high: midi(127) };

    expect(arpTones(c, 1, high).map((n) => n.pitch)).toEqual([84, 88, 91]);
  });

  it('throws when the chord cannot fit the range', () => {
    const tight: MidiRange = { low: midi(72), high: midi(78) };

    expect(() => arpTones(c, 1, tight)).toThrow(RangeError);
    expect(() => arpTones(c, 1, tight)).toThrow(/C.*72 to 78/);
  });

  it('keeps the spelling', () => {
    const fSharp = chordAt('F#', 'triad', 5);

    expect(arpTones(fSharp, 1, range).map((n) => n.name)).toEqual(['C#', 'E#', 'G#']);
  });
});

describe('toneAt', () => {
  const pitchesAt = (
    chord: ScaleChord,
    octaves: 1 | 2 | 3,
    places: readonly number[],
    within = range,
  ) => places.map((place) => toneAt(arpTones(chord, octaves, within), place).pitch);

  it('goes on into the octave above the highest tone', () => {
    expect(pitchesAt(chordAt('C', 'triad', 1), 1, [0, 2, 3, 4])).toEqual([72, 79, 84, 88]);
    expect(pitchesAt(chordAt('C', 'seventh', 1), 2, [7, 8])).toEqual([95, 96]);
  });

  it('counts from the tones there are where top octaves were dropped', () => {
    const narrow: MidiRange = { low: midi(72), high: midi(95) };

    expect(pitchesAt(chordAt('C', 'triad', 1), 3, [5, 6], narrow)).toEqual([91, 96]);
  });

  it('throws without tones', () => {
    expect(() => toneAt([], 0)).toThrow(RangeError);
  });
});
