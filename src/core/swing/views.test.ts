import { describe, expect, it } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { swingOf, swungSequence, unswung } from './sequence';
import { FULL_SWING, HEAVY_SWING, NO_SWING, swungCellOf } from './swing';
import type { Swing } from './swing';

function note(start: number, length: number): NoteEvent {
  return {
    start: position(start),
    length: duration(length),
    pitch: midi(60),
    name: pitchName(noteName('C'), midi(60)),
    velocity: velocity(0.8),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'arp',
  };
}

const swungNotes = (...events: NoteEvent[]) => {
  const sequence: Sequence = { events, length: stepCount(32) };

  return swungSequence(sequence, FULL_SWING, new Set()).events;
};

describe('swingOf', () => {
  it('is the loop’s swing for a part that it moves, else Off', () => {
    expect(swingOf(swungNotes(note(1, 1)), FULL_SWING)).toBe(FULL_SWING);
    expect(swingOf(swungNotes(note(2, 1)), FULL_SWING)).toBe(NO_SWING);
    expect(swingOf([], FULL_SWING)).toBe(NO_SWING);
  });
});

describe('unswung', () => {
  it('puts a note back on its straight place, a strum too', () => {
    const struck = { ...note(1.5, 2), strum: { from: position(1), pace: 'slow' as const } };
    const [first, second] = swungNotes(note(1, 1), struck).map(unswung);

    expect(first).toStrictEqual(note(1, 1));
    expect(second).toStrictEqual(struck);
  });

  it('gives a note that was never moved as it is', () => {
    const still = note(3, 1);

    expect(unswung(still)).toBe(still);
  });
});

describe('swungCellOf', () => {
  const cellAt = (at: number, cells = 16, swing: Swing = FULL_SWING) =>
    swungCellOf(position(at), stepCount(16), stepCount(cells), swing);

  it('changes to a swung step when its note sounds, in every bar', () => {
    expect([1, 1.23, 1.24, 2, 17, 17.24].map((at) => cellAt(at))).toEqual([0, 0, 1, 2, 16, 17]);
  });

  it('follows the swung places of a grid of 1/32 notes', () => {
    const at = [0.5, 0.65, 0.66, 1.31, 1.32, 1.65, 1.66];

    expect(at.map((place) => cellAt(place, 32, HEAVY_SWING))).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it('is the plain cell when the swing is off', () => {
    expect(swungCellOf(position(1), stepCount(16), stepCount(16), NO_SWING)).toBe(1);
  });
});
