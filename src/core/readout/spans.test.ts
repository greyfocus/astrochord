import { describe, expect, it } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { keyboardSpan, pitchSpan, soundingAt } from '.';

const QUARTER = 0.25;

function arpNote(at: number, pitch: number, name: string): NoteEvent {
  return {
    start: position(at),
    length: duration(QUARTER),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'arp',
  };
}

const sequence: Sequence = {
  events: [arpNote(0, 60, 'C'), arpNote(1, 64, 'E'), arpNote(2, 69, 'A'), arpNote(3, 59, 'B')],
  length: stepCount(16),
};

describe('soundingAt', () => {
  it('lights a short note only while it sounds', () => {
    expect(soundingAt(sequence, position(0.5))).toEqual([]);
    expect(soundingAt(sequence, position(0.1)).map((e) => e.pitch)).toEqual([60]);
  });

  it('includes a note at its start and not at its end', () => {
    expect(soundingAt(sequence, position(1)).map((e) => e.pitch)).toEqual([64]);
    expect(soundingAt(sequence, position(1.25))).toEqual([]);
  });
});

describe('soundingAt with triplets', () => {
  it('finds one note at each sixteenth triplet start', () => {
    const starts = Array.from({ length: 96 }, (_, slot) => (slot * 4) / 6);
    const triplets: Sequence = {
      events: starts.map((at) => ({
        ...arpNote(0, 60, 'C'),
        start: position(at),
        length: duration(4 / 6),
      })),
      length: stepCount(64),
    };

    expect(starts.map((at) => soundingAt(triplets, position(at)).length)).toEqual(
      starts.map(() => 1),
    );
  });
});

describe('pitchSpan', () => {
  it('gives the lowest and highest pitch', () => {
    expect(pitchSpan(sequence)).toEqual({ low: 59, high: 69 });
  });

  it('gives null for an empty sequence', () => {
    expect(pitchSpan({ events: [], length: stepCount(0) })).toBeNull();
  });
});

describe('keyboardSpan', () => {
  it('runs from the C at or below to the B at or above', () => {
    expect(keyboardSpan({ low: midi(59), high: midi(69) })).toEqual({ low: 48, high: 71 });
  });

  it('adds an octave above to reach two octaves', () => {
    expect(keyboardSpan({ low: midi(60), high: midi(64) })).toEqual({ low: 60, high: 83 });
  });

  it('is C3 to B4 when nothing plays', () => {
    expect(keyboardSpan(null)).toEqual({ low: 60, high: 83 });
  });
});
