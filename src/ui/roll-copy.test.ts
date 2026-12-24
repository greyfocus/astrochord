import { describe, expect, test } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import type { PitchClass } from '$core/theory';
import { duration, position, stepCount } from '$core/time';
import { barTexts, barTitle, expandLabel, lengthLabel, rollTitle } from './roll-copy.js';
import { studioOf } from './views-fixtures';

const [C_AM, E_FLAT] = [studioOf([1, 6]).chords, studioOf([1], {}, { tonic: 3 as PitchClass })];

/** A sequence of notes as `[step, length, pitch, spelling]`. */
function sequenceOf(
  length: number,
  notes: readonly (readonly [number, number, number, string])[],
): Sequence {
  const events = notes.map(([at, long, pitch, name]) => ({
    start: position(at),
    length: duration(long),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
  }));

  return { length: stepCount(length), events: events as unknown as NoteEvent[] };
}

test('each part has a title and a button label', () => {
  expect([rollTitle('chords'), rollTitle('arp'), rollTitle('bass')]).toEqual([
    'Chord notes',
    'Arp notes',
    'Bass notes',
  ]);
  expect([expandLabel('chords'), expandLabel('arp'), expandLabel('bass')]).toEqual([
    'Larger chord notes',
    'Larger arp notes',
    'Larger bass notes',
  ]);
});

test('a bar is titled by its number and chord', () => {
  expect(barTitle(1, C_AM[1])).toBe('2 · Am');
  expect(barTitle(0, E_FLAT.chords[0])).toBe('1 · E♭');
  expect(barTitle(2, undefined)).toBe('3');
});

test.each([
  [0.25, 'a quarter of a step'],
  [0.5, 'half a step'],
  [1, '1 step'],
  [2, '2 steps'],
  [4, '4 steps'],
  [6, '6 steps'],
  [8, '8 steps'],
  [10, '10 steps'],
  [12, '12 steps'],
  [16, '16 steps'],
])('a length of %s steps reads "%s"', (length, text) => {
  expect(lengthLabel(duration(length))).toBe(text);
});

describe('the text list', () => {
  test('gives notes that share start and length together, lowest first', () => {
    const sequence = sequenceOf(32, [
      [16, 2, 69, 'A'],
      [16, 2, 72, 'C'],
      [16, 2, 76, 'E'],
      [20, 1, 74, 'D'],
    ]);

    expect(barTexts(sequence, C_AM, '4/4')).toEqual([
      'Bar 1, C: no notes',
      'Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; D4 at 2.2, 1 step',
    ]);
  });

  test('parts notes of one start that differ in length', () => {
    const sequence = sequenceOf(16, [
      [0, 16, 48, 'C'],
      [0, 2, 64, 'E'],
    ]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '4/4')).toEqual([
      'Bar 1, C: C2 at 1.1, 16 steps; E3 at 1.1, 2 steps',
    ]);
  });

  test('gives a start between counts its sixteenth', () => {
    const sequence = sequenceOf(32, [[22, 0.5, 60, 'C']]);

    expect(barTexts(sequence, C_AM, '4/4')[1]).toBe('Bar 2, Am: C3 at 2.2.3, half a step');
  });

  test('counts eighths in 6/8', () => {
    const sequence = sequenceOf(12, [[11, 0.25, 60, 'C']]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '6/8')).toEqual([
      'Bar 1, C: C3 at 1.6.2, a quarter of a step',
    ]);
  });

  test('spells sharps and flats with their glyphs', () => {
    const sequence = sequenceOf(16, [
      [0, 1, 61, 'C#'],
      [1, 1, 63, 'Eb'],
    ]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '4/4')).toEqual([
      'Bar 1, C: C♯3 at 1.1, 1 step; E♭3 at 1.1.2, 1 step',
    ]);
  });
});
