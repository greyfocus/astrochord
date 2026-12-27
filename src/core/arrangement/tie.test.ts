import { describe, expect, it } from 'vitest';

import { midi, noteName, pitchName } from '$core/theory';

import { handNote } from './arrange-fixtures';
import type { NoteEvent } from './events';
import { tied } from './tie';

const BAR = 16;

/** A block note of a bar, from 0. */
function held(bar: number, pitch: number, letter = 'C'): NoteEvent {
  return handNote(bar * BAR, BAR, {
    pitch: midi(pitch),
    name: pitchName(noteName(letter), midi(pitch)),
  });
}

const lowestAndFirst = (a: NoteEvent, b: NoteEvent) => a.start - b.start || a.pitch - b.pitch;

const of = (...bars: NoteEvent[][]) =>
  [...tied(bars)].sort(lowestAndFirst).map((e) => [e.start, e.pitch, e.length, e.ringsOn]);

describe('tied', () => {
  it('joins a key two bars share into one note and strikes the others', () => {
    expect(of([held(0, 60), held(0, 64, 'E')], [held(1, 60), held(1, 65, 'F')])).toEqual([
      [0, 60, 32, ['C3']],
      [0, 64, 16, undefined],
      [16, 65, 16, undefined],
    ]);
  });

  it('goes on for as many bars as the key is shared', () => {
    expect(of([held(0, 60)], [held(1, 60)], [held(2, 60)])).toEqual([[0, 60, 48, ['C3', 'C3']]]);
  });

  it('strikes again a key that one bar between did not have', () => {
    expect(of([held(0, 60)], [held(1, 62, 'D')], [held(2, 60)])).toEqual([
      [0, 60, 16, undefined],
      [16, 62, 16, undefined],
      [32, 60, 16, undefined],
    ]);
  });

  it('strikes the same name an octave away', () => {
    expect(of([held(0, 60)], [held(1, 72)])).toEqual([
      [0, 60, 16, undefined],
      [16, 72, 16, undefined],
    ]);
  });

  it('keeps the name each bar spells a shared key with', () => {
    const notes = tied([[held(0, 68, 'G#')], [held(1, 68, 'Ab')]]);

    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ name: 'G#3', ringsOn: ['Ab3'], length: 32 });
  });
});
