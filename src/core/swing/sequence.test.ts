import { describe, expect, it } from 'vitest';

import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';

import { straightOf, swings, swungParts, swungSequence } from './sequence';
import { HEAVY_SWING, LIGHT_SWING, NO_SWING } from './swing';

const NONE: ReadonlySet<Part> = new Set();

function note(start: number, length: number, of: Partial<NoteEvent> = {}): NoteEvent {
  return {
    start: position(start),
    length: duration(length),
    pitch: midi(60),
    name: pitchName(noteName('C'), midi(60)),
    velocity: velocity(0.8),
    articulation: 'sustain',
    sound: soundId('test'),
    part: 'chords',
    ...of,
  };
}

const loop = (...events: NoteEvent[]): Sequence => ({ events, length: stepCount(32) });

/** Start and end of each event, to four places. */
const spans = (events: readonly NoteEvent[]) =>
  events.map(({ start, length }) => [
    Number(start.toFixed(4)),
    Number((start + length).toFixed(4)),
  ]);

const strum = (from: number) => ({ from: position(from), pace: 'slow' as const });

describe('swings', () => {
  it('is true for a part with a note between two eighths', () => {
    expect(swings([note(0, 1), note(3, 1)])).toBe(true);
    expect(swings([note(2.5, 0.5)])).toBe(true);
  });

  it('is false for eighths, whatever their ends', () => {
    expect(swings([note(0, 3), note(4, 1), note(6, 1.5)])).toBe(false);
    expect(swings([])).toBe(false);
  });

  it('counts the start of the strike of a strum, not of each note', () => {
    expect(swings([note(4.5, 1.5, { strum: strum(4) })])).toBe(false);
    expect(swings([note(5.5, 1.5, { strum: strum(5) })])).toBe(true);
  });
});

describe('swungParts', () => {
  const sequence = loop(
    note(1, 1),
    note(1.3333, 1, { part: 'arp' }),
    note(2, 1, { part: 'bass' }),
    note(3, 1, { part: 'drums' }),
  );

  it('are those with a note between two eighths', () => {
    expect([...swungParts(sequence, NONE)]).toEqual(['chords', 'arp', 'drums']);
  });

  it('leave out the parts written in triplets', () => {
    expect([...swungParts(sequence, new Set<Part>(['arp', 'drums']))]).toEqual(['chords']);
  });

  it('are the same for the loop that was swung', () => {
    const swung = swungSequence(sequence, HEAVY_SWING, NONE);

    expect([...swungParts(swung, NONE)]).toEqual(['chords', 'arp', 'drums']);
  });
});

describe('swungSequence', () => {
  it('returns the sequence it was given when swing is off', () => {
    const sequence = loop(note(1, 1), note(3, 2.5));

    expect(swungSequence(sequence, NO_SWING, NONE)).toBe(sequence);
  });

  it('moves starts and ends, over a bar line too, and keeps the straight places', () => {
    const events = [note(1, 1), note(3, 2), note(15, 2), note(20, 5)];
    const swung = swungSequence(loop(...events), LIGHT_SWING, NONE);

    expect(spans(swung.events)).toEqual([
      [1.16, 2],
      [3.16, 5.16],
      [15.16, 17.16],
      [20, 25.16],
    ]);
    expect(swung.length).toBe(32);
    expect(swung.events.map((event) => event.straight)).toEqual(
      events.map(({ start, length }) => ({ start, length })),
    );
  });

  it('leaves a part of eighths as it is, its odd ends too', () => {
    const still = note(2, 3, { part: 'bass' });
    const swung = swungSequence(loop(note(1, 1), still), HEAVY_SWING, NONE);

    expect(swung.events[1]).toBe(still);
    expect(still.straight).toBeUndefined();
  });

  it('leaves a part written in triplets as it is', () => {
    const triplet = note(4 / 3, 4 / 3, { part: 'arp' });
    const swung = swungSequence(loop(note(1, 1), triplet), HEAVY_SWING, new Set<Part>(['arp']));

    expect(swung.events[1]).toBe(triplet);
  });

  it('keeps an open hat until the closed hat that ends it', () => {
    const open = note(6, 1, { part: 'drums' });
    const closed = note(7, 1, { part: 'drums' });
    const swung = swungSequence(loop(open, closed), HEAVY_SWING, NONE);

    expect(spans(swung.events)).toEqual([
      [6, 7.32],
      [7.32, 8],
    ]);
  });

  it('moves a strum on an odd step as a whole, its gaps kept and its ends moved as ends', () => {
    const events = [
      note(1, 4, { strum: strum(1) }),
      note(1.5, 3.5, { strum: strum(1), pitch: midi(64) }),
    ];
    const swung = swungSequence(loop(...events), HEAVY_SWING, NONE);

    expect(spans(swung.events)).toEqual([
      [1.32, 5.32],
      [1.82, 5.32],
    ]);
    expect(swung.events.map((event) => event.strum?.from)).toEqual([1.32, 1.32]);
    expect(swung.events.map(straightOf)).toEqual([
      { start: 1, length: 4, strumFrom: 1 },
      { start: 1.5, length: 3.5, strumFrom: 1 },
    ]);
  });

  it('leaves the notes of a strum on an even step where they start', () => {
    const events = [
      note(1, 1, { part: 'chords' }),
      note(4, 3, { strum: strum(4) }),
      note(4.5, 2.5, { strum: strum(4), pitch: midi(64) }),
    ];
    const swung = swungSequence(loop(...events), HEAVY_SWING, NONE);

    expect(spans(swung.events).slice(1)).toEqual([
      [4, 7.32],
      [4.5, 7.32],
    ]);
  });

  it('keeps a tied note one note, with the names it rings on with', () => {
    const ringsOn = [pitchName(noteName('C'), midi(60))];
    const swung = swungSequence(loop(note(15, 18, { ringsOn })), HEAVY_SWING, NONE);

    expect(swung.events).toHaveLength(1);
    expect(spans(swung.events)).toEqual([[15.32, 33.32]]);
    expect(swung.events[0]?.ringsOn).toBe(ringsOn);
  });

  it('sorts what moved past another part’s note', () => {
    const events = [
      note(1, 1, { strum: strum(1) }),
      note(1.5, 0.5, { strum: strum(1), pitch: midi(64) }),
      note(1.5, 1, { part: 'arp' }),
    ];
    const swung = swungSequence(loop(...events), HEAVY_SWING, NONE);

    // The strum keeps its gap of half a step, so the arpeggio's note now falls inside it.
    expect(swung.events.map((event) => event.part)).toEqual(['chords', 'arp', 'chords']);
    expect(swung.events.map((event) => Number(event.start.toFixed(4)))).toEqual([1.32, 1.66, 1.82]);
  });
});

describe('straightOf', () => {
  it('is the event’s own place when it was not swung', () => {
    expect(straightOf(note(3, 2))).toEqual({ start: 3, length: 2 });
    expect(straightOf(note(4.5, 2, { strum: strum(4) }))).toEqual({
      start: 4.5,
      length: 2,
      strumFrom: 4,
    });
  });

  it('gives back a triplet’s place exactly', () => {
    const triplet = note(8 / 3, 4 / 3, { part: 'arp' });
    const swung = swungSequence(loop(triplet), HEAVY_SWING, NONE);

    expect(straightOf(swung.events[0] as NoteEvent)).toEqual({ start: 8 / 3, length: 4 / 3 });
  });
});
