import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { SEMITONES_PER_OCTAVE, midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { rollRows } from '.';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function note(at: number, pitch: number, part: Part): NoteEvent {
  return {
    start: position(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName(NAMES[pitch % SEMITONES_PER_OCTAVE] ?? 'C'), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part,
  };
}

function loop(...events: NoteEvent[]): Sequence {
  return { events, length: stepCount(16) };
}

/** One note a step at the given pitches, all of one part. */
const atPitches = (part: Part, ...pitches: number[]): Sequence =>
  loop(...pitches.map((pitch, i) => note(i, pitch, part)));

/** Every semitone from `high` down to `low`. */
const down = (high: number, low: number) =>
  Array.from({ length: high - low + 1 }, (_, i) => high - i);

describe('rollRows of a melodic part', () => {
  const rows = (...pitches: number[]) => rollRows(atPitches('arp', ...pitches), 'arp');

  it('runs a semitone beyond the notes on each side, from the top', () => {
    expect(rows(60, 76)).toEqual(down(77, 59));
  });

  it('covers an octave at least, around a single pitch', () => {
    expect(rows(60)).toEqual(down(66, 55));
  });

  it('pads above first', () => {
    expect(rows(60, 61)).toEqual(down(66, 55));
    expect(rows(60, 62)).toEqual(down(67, 56));
  });

  it('stays within MIDI', () => {
    expect(rows(0)).toEqual(down(11, 0));
    expect(rows(127)).toEqual(down(127, 116));
    expect(rows(0, 127)).toEqual(down(127, 0));
  });

  it('reads its own part’s notes alone', () => {
    const sequence = loop(note(0, 60, 'arp'), note(1, 90, 'chords'), note(2, 36, 'drums'));

    expect(rollRows(sequence, 'arp')).toEqual(down(66, 55));
    expect(rollRows(sequence, 'bass')).toBeNull();
  });
});

describe('rollRows of the drums', () => {
  it('has a row for each drum that plays and no other, in the drums’ order', () => {
    // Kick, snare, rim and ride: the rim stands above the snare, whose key is higher.
    const sequence = atPitches('drums', 36, 38, 37, 36, 51);

    expect(rollRows(sequence, 'drums')).toEqual([51, 37, 38, 36]);
  });

  it('gives null with no drum playing', () => {
    expect(rollRows(loop(note(0, 60, 'chords')), 'drums')).toBeNull();
  });
});
