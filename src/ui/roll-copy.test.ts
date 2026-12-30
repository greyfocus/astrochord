import { describe, expect, test } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import type { PitchClass } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import { barTexts, barTitle, expandLabel, lengthLabel, rollTitle } from './roll-copy.js';
import { studioOf } from './views-fixtures';
import { DEFAULT_PARTS } from '$state/parts';
import type { PatternId, Strum } from '$core/rhythm';
import type { BeatId, BentDrum } from '$core/drums';
import { partSequence } from '$core/readout';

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
  const parts = ['chords', 'arp', 'bass', 'drums'] as const;

  expect(parts.map(rollTitle)).toEqual(['Chord notes', 'Arp notes', 'Bass notes', 'Drum notes']);
  expect(parts.map(expandLabel)).toEqual([
    'Larger chord notes',
    'Larger arp notes',
    'Larger bass notes',
    'Larger drum notes',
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

/** The list of C major triads with these degrees, close voiced, in this rhythm and strum. */
function strummedTexts(
  degrees: Parameters<typeof studioOf>[0],
  pattern: PatternId,
  strum: Strum,
): readonly string[] {
  const studio = studioOf(degrees, {
    chords: { ...DEFAULT_PARTS.chords, voicing: 'close', pattern, strum },
  });

  return barTexts(studio.sequence, studio.chords, '4/4', stepCount(16));
}

describe('a strummed strike', () => {
  test.each([
    ['fast', 'a 1/128 note'],
    ['slow', 'a 1/32 note'],
  ] as const)('at %s is one phrase at its step, with the lengths without Strum', (strum, gap) => {
    expect(strummedTexts([1, 1], 'block', strum)[1]).toBe(
      `Bar 2, C: C3 E3 G3 at 2.1, strummed ${gap} apart, 16 steps`,
    );
  });

  test('names the notes of each length where they differ, as in Ballad', () => {
    expect(strummedTexts([1], 'ballad', 'fast')[0]).toMatch(
      /^Bar 1, C: C3 E3 G3 at 1\.1, strummed a 1\/128 note apart: C3 for 16 steps, E3 G3 for 6 steps; /,
    );
  });

  test('names three lengths, longest first, as in Tied', () => {
    expect(strummedTexts([1, 6, 4], 'tied', 'fast')[0]).toBe(
      'Bar 1, C: C3 E3 G3 at 1.1, strummed a 1/128 note apart: C3 for 48 steps, E3 for 32 steps, G3 for 16 steps',
    );
  });

  test('names the longest first though a higher note has it', () => {
    const strum = { from: position(0), pace: 'fast' } as const;
    const { length, events } = sequenceOf(16, [
      [0, 2, 48, 'C'],
      [0.125, 7.875, 64, 'E'],
    ]);
    const sequence = { length, events: events.map((event) => ({ ...event, strum })) };

    expect(barTexts(sequence, C_AM.slice(0, 1), '4/4', stepCount(16))).toEqual([
      'Bar 1, C: C2 E3 at 1.1, strummed a 1/128 note apart: E3 for 8 steps, C2 for 2 steps',
    ]);
  });

  test('leaves a ringing note out of the strike’s phrase', () => {
    const [, second, third] = strummedTexts([1, 4, 4], 'tied', 'slow');

    expect(second).toBe(
      'Bar 2, F: C3 still ringing; F3 A3 at 2.1, strummed a 1/32 note apart, 32 steps',
    );
    expect(third).toBe('Bar 3, F: C3 F3 A3 still ringing');
  });

  test('leaves a note struck alone as it is, as in Boom-chick', () => {
    expect(strummedTexts([1], 'boom-chick', 'slow')[0]).toMatch(
      /^Bar 1, C: C3 at 1\.1, 4 steps; E3 G3 at 1\.2, strummed a 1\/32 note apart, 2 steps; /,
    );
  });

  test('names the gap it really has: Backbeat’s triads at Slow take Fast’s', () => {
    expect(strummedTexts([1], 'backbeat', 'slow')[0]).toBe(
      'Bar 1, C: C3 E3 G3 at 1.2, strummed a 1/128 note apart, 1 step; C3 E3 G3 at 1.4, strummed a 1/128 note apart, 1 step',
    );
  });
});

/** The large list of the drums over two bars, C and Am, at this meter and these cells. */
function drumTexts(beat: BeatId, cells: number, bent: readonly BentDrum[] = []) {
  const drums = { ...DEFAULT_PARTS.drums, on: true, beat, bent };
  const studio = studioOf([1, 6], { drums });

  return barTexts(partSequence(studio.sequence, 'drums'), studio.chords, '4/4', stepCount(cells));
}

describe('the text list of the drums', () => {
  test('names drums, with a strength when not normal and no length', () => {
    const [first] = drumTexts('boom-bap', 16);

    expect(first).toBe(
      'Bar 1, C: Closed hat, Kick at 1.1: Kick loud; Closed hat at 1.1.3; ' +
        'Closed hat, Snare at 1.2: Snare loud; Closed hat at 1.2.3; Kick at 1.2.4; ' +
        'Closed hat at 1.3; Snare at 1.3.2, soft; Closed hat, Kick at 1.3.3; ' +
        'Closed hat, Snare at 1.4: Snare loud; Closed hat at 1.4.3',
    );
  });

  test('gives the open hat its length, and hits of one strength it once', () => {
    const [first] = drumTexts('two-step', 16);

    expect(first).toContain('Open hat at 1.4.3, 2 steps');

    const [hatless] = drumTexts('four-on-the-floor', 16, [{ drum: 'closed', hits: 0, rotate: 0 }]);

    expect(hatless).toContain('Clap, Kick at 1.2, loud');
  });

  test('says a triplet beat’s places and an open hat’s length in thirds of a beat', () => {
    const [first] = drumTexts('shuffle', 12, [{ drum: 'open', hits: 2, rotate: 0 }]);

    // It rings two cells of twelve, two thirds of a beat.
    expect(first).toMatch(/^Bar 1, C: Open hat, Kick at 1\.1: /);
    expect(first).toContain('Open hat loud for two and two thirds steps, Kick loud');
    expect(first).toContain('1.1, triplet 3 of 3');
  });
});
