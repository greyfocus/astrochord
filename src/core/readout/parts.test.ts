import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { partSequence } from '.';

function note(at: number, pitch: number, part: Part): NoteEvent {
  return {
    start: position(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName('C'), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part,
  };
}

const chordsLow = note(0, 48, 'chords');
const arpFirst = note(0, 60, 'arp');
const chordsNext = note(4, 48, 'chords');
const arpNext = note(4, 72, 'arp');
const both: Sequence = {
  events: [chordsLow, arpFirst, chordsNext, arpNext],
  length: stepCount(16),
};

describe('partSequence', () => {
  it('keeps the length and only the chord events, in order', () => {
    expect(partSequence(both, 'chords')).toEqual({
      events: [chordsLow, chordsNext],
      length: both.length,
    });
  });

  it('keeps only the arp events, in order', () => {
    expect(partSequence(both, 'arp')).toEqual({
      events: [arpFirst, arpNext],
      length: both.length,
    });
  });

  it('gives no events for the arp when it is off', () => {
    const off: Sequence = { events: [chordsLow, chordsNext], length: stepCount(16) };

    expect(partSequence(off, 'arp')).toEqual({ events: [], length: off.length });
  });
});
