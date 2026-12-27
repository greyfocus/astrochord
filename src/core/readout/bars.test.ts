import { describe, expect, it } from 'vitest';

import type { NoteEvent } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { barsOf, notesInBar } from './bars';

const BAR = stepCount(16);
const G_SHARP = midi(68);

function note(start: number, length: number, of: Partial<NoteEvent> = {}): NoteEvent {
  return {
    start: position(start),
    length: duration(length),
    pitch: G_SHARP,
    name: pitchName(noteName('G#'), G_SHARP),
    velocity: velocity(0.8),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'chords',
    ...of,
  };
}

const flat = pitchName(noteName('Ab'), G_SHARP);
const tiedNote = note(16, 48, { ringsOn: [flat, flat] });

describe('barsOf', () => {
  it('gives the bar a struck note starts in', () => {
    expect(barsOf(note(16, 16), BAR)).toEqual({ first: 1, last: 1 });
  });

  it('gives every bar a tied note is named in', () => {
    expect(barsOf(tiedNote, BAR)).toEqual({ first: 1, last: 3 });
  });

  it('gives an arpeggio note between steps the bar of its start', () => {
    expect(barsOf(note(44 / 3, 4 / 3), BAR)).toEqual({ first: 0, last: 0 });
  });

  it('gives a broken chord note that ends at the bar line one bar', () => {
    expect(barsOf(note(14, 2), BAR)).toEqual({ first: 0, last: 0 });
  });
});

describe('notesInBar', () => {
  const events = [tiedNote];

  it('names a tied note in its first bar as struck', () => {
    expect(notesInBar(events, 1, BAR)).toEqual([{ event: tiedNote, name: 'G#3', tied: false }]);
  });

  it('names it in later bars as they spell it, ringing on', () => {
    for (const bar of [2, 3]) {
      expect(notesInBar(events, bar, BAR)).toEqual([{ event: tiedNote, name: 'Ab3', tied: true }]);
    }
  });

  it('has nothing in the bars before and after', () => {
    expect([notesInBar(events, 0, BAR), notesInBar(events, 4, BAR)]).toEqual([[], []]);
  });
});
