import { describe, expect, it } from 'vitest';

import type { StrumPace } from '$core/rhythm';
import { midi } from '$core/theory';

import { handNote } from './arrange-fixtures';
import type { NoteEvent } from './events';
import { strummed } from './strummed';

const GAPS: readonly (readonly [StrumPace, number])[] = [
  ['fast', 0.125],
  ['slow', 0.5],
];
const SIZES = [2, 3, 4, 5];
const PITCHES = [60, 64, 67, 71, 74];
const LONG = 8;

/** A strike of `size` notes on `start`, the highest first, as no order can be relied on. */
function strike(size: number, start = 4, length = LONG): readonly NoteEvent[] {
  return PITCHES.slice(0, size)
    .reverse()
    .map((pitch) => handNote(start, length, { pitch: midi(pitch) }));
}

const byPitch = (events: readonly NoteEvent[]) => [...events].sort((a, b) => a.pitch - b.pitch);

const times = (events: readonly NoteEvent[]) =>
  byPitch(events).map((e) => [e.start, e.start + e.length, e.velocity]);

describe.each(GAPS)('a %s strum', (pace, gap) => {
  it.each(SIZES)('starts %i notes one after another, from the lowest, to one end', (size) => {
    const played = byPitch(strummed(strike(size), pace));

    expect(times(played)).toEqual(
      Array.from({ length: size }, (_, n) => [4 + n * gap, 4 + LONG, 0.8]),
    );
    expect(played.map((e) => e.strum)).toEqual(Array(size).fill({ from: 4, pace }));
  });
});

describe('strummed', () => {
  it('changes nothing when off', () => {
    const events = strike(3);

    expect(strummed(events, 'off')).toBe(events);
  });

  it('leaves a note that starts alone as it is', () => {
    const alone = handNote(0, LONG);

    expect(strummed([alone], 'slow')).toEqual([alone]);
  });

  it('takes the notes of one start as a strike of its own', () => {
    const played = strummed([...strike(2, 0), ...strike(2, 8)], 'slow');

    expect(byPitch(played).map((e) => [e.start, e.strum?.from])).toEqual([
      [0, 0],
      [8, 8],
      [0.5, 0],
      [8.5, 8],
    ]);
  });

  it('gives a short strike Fast’s gap, by its shortest note', () => {
    const notes = [
      handNote(0, 16),
      handNote(0, 1, { pitch: midi(64) }),
      handNote(0, 16, { pitch: midi(67) }),
    ];
    const played = byPitch(strummed(notes, 'slow'));

    expect(played.map((e) => e.start)).toEqual([0, 0.125, 0.25]);
    expect(played.map((e) => e.strum?.pace)).toEqual(Array(3).fill('fast'));
  });
});
