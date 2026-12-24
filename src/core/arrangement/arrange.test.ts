import { describe, expect, it } from 'vitest';

import { ARP_SEED, DEFAULT_ARP, arpeggiate } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { seededRandom } from '$core/random';
import type { Degree } from '$core/theory';
import { voiceProgression } from '$core/voicing';

import { arrangePair, arrangePreview, arrangeProgression, previewLength } from '.';
import type { Sequence } from '.';
import { arranged, degree, narrow, other, wide } from './arrange-fixtures';

function namesAt(sequence: Sequence, at: number, part: 'chords' | 'arp' = 'chords'): string[] {
  return sequence.events.filter((e) => e.start === at && e.part === part).map((e) => e.name);
}

describe('arrangeProgression with the chord part', () => {
  const sequence = arranged([1, 4, 5]);

  it('plays each voicing in its bar, as block chords', () => {
    expect(sequence.length).toBe(48);
    expect(sequence.events).toHaveLength(9);
    expect(sequence.events.map((e) => e.pitch)).toEqual([60, 64, 67, 60, 65, 69, 59, 62, 67]);
    expect(namesAt(sequence, 32)).toEqual(['B2', 'D3', 'G3']);
  });

  it('marks every event as the chord part, a whole bar long', () => {
    for (const event of sequence.events) {
      expect(event.part).toBe('chords');
      expect(event.length).toBe(16);
      expect(event.sound).toBe('test');
      expect(event.velocity).toBe(0.8);
      expect(event.articulation).toBe('sustain');
    }
  });

  it('gives nothing for an empty progression', () => {
    expect(arranged([])).toEqual({ events: [], length: 0 });
  });

  it('applies which notes each hit plays', () => {
    const boomChick = arranged([1], { pattern: 'boom-chick', meter: '3/4' });

    expect(namesAt(boomChick, 0)).toEqual(['C3']);
    expect(namesAt(boomChick, 4)).toEqual(['E3', 'G3']);
    expect(namesAt(boomChick, 8)).toEqual(['E3', 'G3']);
  });

  it('plays one note a hit for a broken chord, counting from the bottom and wrapping', () => {
    const broken = arranged([1], { pattern: 'broken' });
    const lowToHigh = [60, 64, 67];

    expect(broken.events.every((e) => lowToHigh.includes(e.pitch))).toBe(true);
    expect(new Set(broken.events.map((e) => e.start)).size).toBe(broken.events.length);
    expect(broken.events.slice(0, 4).map((e) => e.pitch)).toEqual([60, 64, 67, 60]);
  });

  it('plays nothing for a chord with no notes', () => {
    const sequence = arrangeProgression({
      chords: [degree(1)],
      voicings: [[]],
      meter: '4/4',
      chordPart: { sound: wide, pattern: 'broken' },
      arp: null,
    });

    expect(sequence.events).toEqual([]);
  });

  it('throws when the lists differ in length', () => {
    expect(() =>
      arrangeProgression({
        chords: [degree(1)],
        voicings: [],
        meter: '4/4',
        chordPart: { sound: wide, pattern: 'block' },
        arp: null,
      }),
    ).toThrow(RangeError);
  });
});

describe('arrangeProgression with the arpeggiator', () => {
  it('adds a bar of arpeggio notes per chord, in the arpeggiator part and sound', () => {
    const sequence = arranged([1, 4], { arp: DEFAULT_ARP });
    const arp = sequence.events.filter((e) => e.part === 'arp');

    expect(arp).toHaveLength(16);
    expect(arp.every((e) => e.length === 1 && e.sound === 'other')).toBe(true);
    expect(arp[0]?.pitch).toBe(72);
    expect(arp[0]?.name).toBe('C4');
  });

  it('keeps the arpeggio within the arpeggiator sound, not the chord sound', () => {
    const settings: ArpSettings = { ...DEFAULT_ARP, octaves: 3 };
    const sequence = arranged([1], { arp: settings, arpSound: narrow });
    const arp = sequence.events.filter((e) => e.part === 'arp');
    const chords = sequence.events.filter((e) => e.part === 'chords');

    expect(arp.length).toBeGreaterThan(0);
    expect(arp.every((e) => e.pitch >= 66 && e.pitch <= 84)).toBe(true);
    expect(chords.some((e) => e.pitch < 66)).toBe(true);
  });

  it('sorts the chord part before the arpeggiator on one step', () => {
    const sequence = arranged([1], { arp: DEFAULT_ARP });

    expect(sequence.events.slice(0, 4).map((e) => e.part)).toEqual([
      'chords',
      'chords',
      'chords',
      'arp',
    ]);
  });

  it('repeats a random arpeggio exactly, and differs from bar to bar', () => {
    const settings: ArpSettings = { ...DEFAULT_ARP, mode: 'random', rate: '1/16' };
    const first = arranged([1, 1], { arp: settings });
    const again = arranged([1, 1], { arp: settings });
    const pitches = (from: number, to: number): number[] =>
      first.events
        .filter((e) => e.part === 'arp' && e.start >= from && e.start < to)
        .map((e) => e.pitch);

    expect(first).toEqual(again);
    expect(pitches(0, 16)).not.toEqual(pitches(16, 32));
  });
});

describe('arrangePreview', () => {
  it('strikes the notes together for half a bar', () => {
    const [notes] = voiceProgression([degree(1)], {
      style: 'close',
      voiceLeading: false,
      range: wide.range,
    });
    const sequence = arrangePreview({ notes: notes ?? [], sound: wide, meter: '3/4' });

    expect(previewLength('3/4')).toBe(6);
    expect(sequence.length).toBe(6);
    expect(sequence.events.map((e) => [e.start, e.length, e.pitch, e.name, e.part])).toEqual([
      [0, 6, 60, 'C3', 'chords'],
      [0, 6, 64, 'E3', 'chords'],
      [0, 6, 67, 'G3', 'chords'],
    ]);
    expect(sequence.events.every((e) => e.velocity === 0.8)).toBe(true);
  });
});

describe('the arpeggiator seed', () => {
  const random: ArpSettings = { ...DEFAULT_ARP, mode: 'random', rate: '1/16' };
  const arpPitches = (sequence: Sequence): number[] =>
    sequence.events.filter((e) => e.part === 'arp').map((e) => e.pitch);
  const barPitches = (sequence: Sequence, bar: number): number[] =>
    sequence.events
      .filter((e) => e.part === 'arp' && e.start >= bar * 16 && e.start < (bar + 1) * 16)
      .map((e) => e.pitch);
  const expectedBar = (d: Degree, bar: number, seed: number): number[] =>
    arpeggiate({
      chord: degree(d),
      meter: '4/4',
      settings: random,
      range: other.range,
      bar,
      random: seededRandom(seed + bar),
      riffRandom: seededRandom(seed),
    }).map((n) => n.note.pitch);

  it('seeds each bar with the default seed plus the bar, as package 4 did', () => {
    const sequence = arranged([1, 4], { arp: random });

    expect(barPitches(sequence, 0)).toEqual(expectedBar(1, 0, ARP_SEED));
    expect(barPitches(sequence, 1)).toEqual(expectedBar(4, 1, ARP_SEED));
  });

  it('seeds each bar with the saved seed plus the bar', () => {
    const sequence = arranged([1, 4], { arp: random, seed: 2 });

    expect(barPitches(sequence, 0)).toEqual(expectedBar(1, 0, 2));
    expect(barPitches(sequence, 1)).toEqual(expectedBar(4, 1, 2));
  });

  it('changes the random notes with another seed, and repeats them for the same one', () => {
    const second = arranged([1], { arp: random, seed: 2 });

    expect(arpPitches(second)).not.toEqual(arpPitches(arranged([1], { arp: random })));
    expect(second).toEqual(arranged([1], { arp: random, seed: 2 }));
  });
});

describe('arrangePair', () => {
  const pair = (meter: '4/4' | '3/4'): Sequence => {
    const [first = [], second = []] = voiceProgression([degree(5), degree(1)], {
      style: 'close',
      voiceLeading: true,
      range: wide.range,
    });

    return arrangePair({ first, second, sound: wide, meter });
  };

  const summary = (sequence: Sequence): unknown[][] =>
    sequence.events.map((e) => [e.start, e.length, e.pitch, e.name]);

  it('strikes the first chord at step 0 and the second at half a bar', () => {
    const sequence = pair('4/4');

    expect(sequence.length).toBe(16);
    expect(summary(sequence)).toEqual([
      [0, 8, 67, 'G3'],
      [0, 8, 71, 'B3'],
      [0, 8, 74, 'D4'],
      [8, 8, 67, 'G3'],
      [8, 8, 72, 'C4'],
      [8, 8, 76, 'E4'],
    ]);
    expect(
      sequence.events.every((e) => e.part === 'chords' && e.sound === 'test' && e.velocity === 0.8),
    ).toBe(true);
    expect(new Set(sequence.events.map((e) => e.articulation))).toEqual(new Set(['sustain']));
  });

  it('puts the second chord at step 6 in 3/4, in a bar of 12', () => {
    const sequence = pair('3/4');

    expect(sequence.length).toBe(12);
    expect(summary(sequence)).toEqual([
      [0, 6, 67, 'G3'],
      [0, 6, 71, 'B3'],
      [0, 6, 74, 'D4'],
      [6, 6, 67, 'G3'],
      [6, 6, 72, 'C4'],
      [6, 6, 76, 'E4'],
    ]);
  });
});

describe('arrangeProgression with parts off', () => {
  it('with the chord part off only the arpeggio plays, unchanged', () => {
    const both = arranged([1, 4, 5], { arp: DEFAULT_ARP });
    const alone = arranged([1, 4, 5], { arp: DEFAULT_ARP, chordsOff: true });

    expect(alone.events.length).toBeGreaterThan(0);
    expect(alone.events).toEqual(both.events.filter((e) => e.part === 'arp'));
  });

  it('with both parts off there are no events, and the loop keeps its length', () => {
    expect(arranged([1, 4, 5], { chordsOff: true })).toEqual({ events: [], length: 48 });
  });
});
