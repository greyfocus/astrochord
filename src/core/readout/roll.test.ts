import { describe, expect, it } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { keyNames, rollRows, roomAfter } from '.';

function note(at: number, pitch: number, name = 'C'): NoteEvent {
  return {
    start: position(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    velocity: velocity(0.7),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'arp',
  };
}

function loop(...events: NoteEvent[]): Sequence {
  return { events, length: stepCount(16) };
}

/** One note a step at the given pitches, all named C3: rows do not depend on names. */
const atPitches = (...pitches: number[]): Sequence =>
  loop(...pitches.map((pitch, i) => ({ ...note(i, 60), pitch: midi(pitch) })));

describe('rollRows', () => {
  it('runs a semitone beyond the notes on each side', () => {
    expect(rollRows(atPitches(60, 76))).toEqual({ low: 59, high: 77 });
  });

  it('covers an octave at least, around a single pitch', () => {
    expect(rollRows(atPitches(60))).toEqual({ low: 55, high: 66 });
  });

  it('pads above first', () => {
    expect(rollRows(atPitches(60, 61))).toEqual({ low: 55, high: 66 });
    expect(rollRows(atPitches(60, 62))).toEqual({ low: 56, high: 67 });
  });

  it('stays within MIDI', () => {
    expect(rollRows(atPitches(0))).toEqual({ low: 0, high: 11 });
    expect(rollRows(atPitches(127))).toEqual({ low: 116, high: 127 });
    expect(rollRows(atPitches(0, 127))).toEqual({ low: 0, high: 127 });
  });

  it('gives null with no notes', () => {
    expect(rollRows(loop())).toBeNull();
  });
});

describe('keyNames', () => {
  it('spells a key the way most of its notes do', () => {
    const names = keyNames(loop(note(0, 65, 'F'), note(4, 65, 'E#'), note(8, 65, 'E#')));

    expect([...names]).toEqual([[65, 'E#3']]);
  });

  it('takes the spelling that starts first on a tie', () => {
    expect(keyNames(loop(note(0, 65, 'E#'), note(4, 65, 'F'))).get(midi(65))).toBe('E#3');
    expect(keyNames(loop(note(0, 65, 'F'), note(4, 65, 'E#'))).get(midi(65))).toBe('F3');
  });

  it('names only the keys that play', () => {
    const names = keyNames(loop(note(0, 60), note(1, 64, 'E')));

    expect([...names]).toEqual([
      [60, 'C3'],
      [64, 'E3'],
    ]);
  });
});

describe('roomAfter', () => {
  it('counts to the next start at the pitch, else to the end of the loop', () => {
    expect(roomAfter(loop(note(0, 60), note(2, 64, 'E'), note(4, 60)))).toEqual([4, 14, 12]);
  });

  it('stops at the next start, not a later one', () => {
    expect(roomAfter(loop(note(0, 60), note(4, 60), note(8, 60)))).toEqual([4, 4, 8]);
  });

  it('counts between starts that lie between steps', () => {
    const at = (start: number) => ({ ...note(0, 60), start: position(start) });

    expect(roomAfter(loop(at(0), at(4 / 3)))[0]).toBeCloseTo(4 / 3, 9);
  });

  it('is empty with no notes', () => {
    expect(roomAfter(loop())).toEqual([]);
  });
});
