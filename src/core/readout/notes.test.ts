import { describe, expect, it } from 'vitest';

import { arrangeProgression } from '$core/arrangement';
import type { Sequence } from '$core/arrangement';
import type { PatternId } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import { stepCount } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { barNotes } from '.';

const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  character: 'For tests.',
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

  it('gives empty bars for a part that does not play', () => {
    expect(barNotes(sequenceOf('block'), 'arp', '4/4')).toEqual([[], [], []]);
  });

  it('gives no bars for an empty sequence', () => {
    expect(barNotes({ events: [], length: stepCount(0) }, 'chords', '4/4')).toEqual([]);
  });
});
