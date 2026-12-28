import { describe, expect, it } from 'vitest';

import { arrangeProgression } from '$core/arrangement';
import type { Sequence } from '$core/arrangement';
import type { PatternId } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, pitchName, scaleChords } from '$core/theory';
import { duration, position, stepCount, seconds } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { barNotes } from '.';

const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
  character: 'For tests.',
  family: 'keys',
  credit: null,
};

const triads = scaleChords(noteName('C'), 'major', 'triad');

function sequenceOf(pattern: PatternId): Sequence {
  const chords = [1, 4, 5].map((n) => {
    const found = triads.find((t) => t.degree === n);

    if (found === undefined) throw new Error('no chord');

    return found;
  });

  return arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style: 'close', voiceLeading: true, range: sound.range }),
    meter: '4/4',
    chordPart: { sound, pattern },
    arp: null,
  });
}

const EXPECTED = [
  ['C3', 'E3', 'G3'],
  ['C3', 'F3', 'A3'],
  ['B2', 'D3', 'G3'],
];

function names(sequence: Sequence): string[][] {
  return barNotes(sequence, 'chords', '4/4').map((bar) => bar.map((n) => n.name));
}

describe('barNotes', () => {
  it('lists each bar of the chord part, lowest first', () => {
    expect(names(sequenceOf('block'))).toEqual(EXPECTED);
  });

  it('lists the same notes for a pattern that plays them in pieces', () => {
    expect(names(sequenceOf('boom-chick'))).toEqual(EXPECTED);
  });

  it('gives the pitch with each name', () => {
    expect(barNotes(sequenceOf('block'), 'chords', '4/4')[2]?.map((n) => n.pitch)).toEqual([
      59, 62, 67,
    ]);
  });

  it('keeps the order and the repeats of the notes as played', () => {
    const played = barNotes(sequenceOf('boom-chick'), 'chords', '4/4', 'as-played')[0] ?? [];
    const starts = sequenceOf('boom-chick')
      .events.filter((e) => e.start < 16)
      .sort((a, b) => a.start - b.start);

    expect(played.map((n) => n.pitch)).toEqual(starts.map((e) => e.pitch));
    expect(played.length).toBeGreaterThan(EXPECTED[0]?.length ?? 0);
  });

  it('puts the notes as played in the order of their steps', () => {
    const { events, length } = sequenceOf('boom-chick');
    const backwards = { length, events: [...events].reverse() };

    expect(barNotes(backwards, 'chords', '4/4', 'as-played')[0]?.[0]?.pitch).toBe(
      barNotes(sequenceOf('boom-chick'), 'chords', '4/4', 'as-played')[0]?.[0]?.pitch,
    );
  });

  it('puts triplets over two bars in their bars, in both orders', () => {
    const { events } = sequenceOf('block');
    // Eighth triplets: twelve to a bar, the first of bar 2 a rounding error short of its line.
    const starts = [0, 4 / 3, 44 / 3, 16 - 1e-9, 52 / 3];
    const pitches = [67, 60, 64, 72, 62];
    const triplets = starts.map((start, i) => ({
      ...(events[0] as (typeof events)[number]),
      start: position(start),
      pitch: midi(pitches[i] ?? 0),
    }));
    const backwards = { length: stepCount(32), events: triplets.reverse() };
    const of = (order: 'lowest-first' | 'as-played') =>
      barNotes(backwards, 'chords', '4/4', order).map((bar) => bar.map((n) => n.pitch));

    expect(of('as-played')).toEqual([
      [67, 60, 64],
      [72, 62],
    ]);
    expect(of('lowest-first')).toEqual([
      [60, 64, 67],
      [62, 72],
    ]);
  });

  it('lists a ringing note with the struck ones, as its bar spells it', () => {
    const [struck] = sequenceOf('block').events;
    const note = (start: number, pitch: number, letter: 'G#' | 'D') => ({
      ...(struck as NonNullable<typeof struck>),
      start: position(start),
      length: duration(16),
      pitch: midi(pitch),
      name: pitchName(noteName(letter), midi(pitch)),
    });
    const flat = pitchName(noteName('Ab'), midi(68));
    const events = [
      { ...note(0, 68, 'G#'), length: duration(32), ringsOn: [flat] },
      note(16, 62, 'D'),
    ];
    const bar = (order: 'lowest-first' | 'as-played') =>
      barNotes({ events, length: stepCount(32) }, 'chords', '4/4', order)[1];

    expect(bar('lowest-first')).toEqual([
      { name: 'D3', pitch: 62, tied: false },
      { name: 'Ab3', pitch: 68, tied: true },
    ]);
    expect(bar('as-played')?.map((n) => n.name)).toEqual(['Ab3', 'D3']);
  });

  it('gives empty bars for a part that does not play', () => {
    expect(barNotes(sequenceOf('block'), 'arp', '4/4')).toEqual([[], [], []]);
  });

  it('gives no bars for an empty sequence', () => {
    expect(barNotes({ events: [], length: stepCount(0) }, 'chords', '4/4')).toEqual([]);
  });
});
