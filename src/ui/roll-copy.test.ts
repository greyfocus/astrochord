import { describe, expect, test } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import type { PitchClass } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import { barTexts, barTitle, expandLabel, lengthLabel, rollTitle } from './roll-copy.js';
import { studioOf } from './views-fixtures';
import { DEFAULT_PARTS } from '$state/parts';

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
  [1 / 8, 'an eighth of a step'],
  [1 / 6, 'a sixth of a step'],
  [1 / 4, 'a quarter of a step'],
  [1 / 3, 'a third of a step'],
  [1 / 2, 'half a step'],
  [2 / 3, 'two thirds of a step'],
  [4 / 3, 'one and a third steps'],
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
  expect(lengthLabel(duration(length + 1e-12))).toBe(text);
  expect(lengthLabel(duration(length - 1e-12))).toBe(text);
});

describe('the text list', () => {
  test('gives notes that share start and length together, lowest first', () => {
    const sequence = sequenceOf(32, [
      [16, 2, 69, 'A'],
      [16, 2, 72, 'C'],
      [16, 2, 76, 'E'],
      [20, 1, 74, 'D'],
    ]);

    expect(barTexts(sequence, C_AM, '4/4', stepCount(16))).toEqual([
      'Bar 1, C: no notes',
      'Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; D4 at 2.2, 1 step',
    ]);
  });

  test('parts notes of one start that differ in length', () => {
    const sequence = sequenceOf(16, [
      [0, 16, 48, 'C'],
      [0, 2, 64, 'E'],
    ]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '4/4', stepCount(16))).toEqual([
      'Bar 1, C: C2 at 1.1, 16 steps; E3 at 1.1, 2 steps',
    ]);
  });

  test('gives a start between counts its sixteenth', () => {
    const sequence = sequenceOf(32, [[22, 0.5, 60, 'C']]);

    expect(barTexts(sequence, C_AM, '4/4', stepCount(16))[1]).toBe(
      'Bar 2, Am: C3 at 2.2.3, half a step',
    );
  });

  test('counts eighths in 6/8', () => {
    const sequence = sequenceOf(12, [[11, 0.25, 60, 'C']]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '6/8', stepCount(12))).toEqual([
      'Bar 1, C: C3 at 1.6.2, a quarter of a step',
    ]);
  });

  test.each([
    { rate: '1/8T', meter: '4/4', cells: 12, within: 4 / 3, place: '2.1, triplet 2 of 3' },
    {
      rate: '1/8T, on a later count',
      meter: '3/4',
      cells: 9,
      within: 4 + 8 / 3,
      place: '2.2, triplet 3 of 3',
    },
    { rate: '1/16T', meter: '4/4', cells: 24, within: 2 / 3, place: '2.1, triplet 2 of 6' },
    { rate: '1/16T, on a sixteenth', meter: '4/4', cells: 24, within: 2, place: '2.1.3' },
    { rate: '1/8T, on a count', meter: '4/4', cells: 12, within: 4, place: '2.2' },
    { rate: '1/32', meter: '4/4', cells: 32, within: 2.5, place: '2.1.3 and a half' },
    {
      rate: '1/32, in the first sixteenth',
      meter: '4/4',
      cells: 32,
      within: 0.5,
      place: '2.1.1 and a half',
    },
    { rate: '1/32 in 6/8', meter: '6/8', cells: 24, within: 2.5, place: '2.2.1 and a half' },
  ] as const)('names a start at $rate', ({ meter, cells, within, place }) => {
    const bar = stepsPerBar(meter);
    const sequence = sequenceOf(2 * bar, [[bar + within, 0.5, 60, 'C']]);

    expect(barTexts(sequence, C_AM, meter, stepCount(cells))[1]).toBe(
      `Bar 2, Am: C3 at ${place}, half a step`,
    );
  });

  test('names a triplet start in the sixteenth bar', () => {
    const sequence = sequenceOf(16 * 16, [[15 * 16 + 4 / 3, 4 / 3, 60, 'C']]);

    expect(barTexts(sequence, C_AM, '4/4', stepCount(12))[15]).toBe(
      'Bar 16: C3 at 16.1, triplet 2 of 3, one and a third steps',
    );
  });

  test('spells sharps and flats with their glyphs', () => {
    const sequence = sequenceOf(16, [
      [0, 1, 61, 'C#'],
      [1, 1, 63, 'Eb'],
    ]);

    expect(barTexts(sequence, C_AM.slice(0, 1), '4/4', stepCount(16))).toEqual([
      'Bar 1, C: C♯3 at 1.1, 1 step; E♭3 at 1.1.2, 1 step',
    ]);
  });
});

const tiedOf = (degrees: Parameters<typeof studioOf>[0]) =>
  studioOf(degrees, { chords: { ...DEFAULT_PARTS.chords, voicing: 'close', pattern: 'tied' } });

test('a bar that notes ring into names them first', () => {
  const studio = tiedOf([1, 6]);
  const [, second] = barTexts(studio.sequence, studio.chords, '4/4', stepCount(16));

  expect(second).toBe('Bar 2, Am: C3 E3 still ringing; A3 at 2.1, 16 steps');
});

test('a bar with nothing struck has only its ringing notes', () => {
  const studio = tiedOf([1, 6, 6]);
  const [, , third] = barTexts(studio.sequence, studio.chords, '4/4', stepCount(16));

  expect(third).toBe('Bar 3, Am: C3 E3 A3 still ringing');
});
