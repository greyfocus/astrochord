import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { midi } from '$core/theory';
import type { MidiRange, ScaleChord } from '$core/theory';

import { chordAt } from './arp-fixtures';
import { arpSteps, arpeggiate } from './arpeggiate';
import { inventRiff, riffTone } from './riff';
import { arpTones } from './tones';
import { DEFAULT_ARP } from './types';
import type { ArpNote, ArpSettings } from './types';

const range: MidiRange = { low: midi(48), high: midi(96) };
const c: ScaleChord = chordAt('C', 'triad', 1);

function play(
  settings: Partial<ArpSettings>,
  meter: '3/4' | '4/4' | '6/8' = '4/4',
): readonly ArpNote[] {
  return arpeggiate({
    chord: c,
    meter,
    settings: { ...DEFAULT_ARP, ...settings },
    range,
    random: seededRandom(5),
    riffRandom: seededRandom(5),
  });
}

describe('arpSteps', () => {
  it.each([
    ['4/4', '1/4', 4],
    ['4/4', '1/8', 8],
    ['4/4', '1/16', 16],
    ['3/4', '1/4', 3],
    ['3/4', '1/8', 6],
    ['3/4', '1/16', 12],
    ['6/8', '1/4', 3],
    ['6/8', '1/8', 6],
    ['6/8', '1/16', 12],
  ] as const)('counts the steps of %s at %s as %i', (meter, rate, expected) => {
    expect(arpSteps(meter, rate)).toBe(expected);
  });
});

describe('arpeggiate', () => {
  it('fits hits and rotation to a bar of three steps', () => {
    expect(play({ rate: '1/4', hits: 1 }, '3/4').map((n) => n.start)).toEqual([0]);
    expect(play({ rate: '1/4', hits: 1, rotate: 1 }, '3/4').map((n) => n.start)).toEqual([4]);
  });

  it('wraps a rotation past the steps of the bar', () => {
    expect(play({ rate: '1/4', hits: 2, rotate: 7 })).toEqual(
      play({ rate: '1/4', hits: 2, rotate: 3 }),
    );
  });

  it('plays eight notes up at 1/8 with accents on the beats', () => {
    const notes = play({});

    expect(notes.map((n) => n.start)).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
    expect(notes.map((n) => n.note.pitch)).toEqual([72, 76, 79, 72, 76, 79, 72, 76]);
    expect(notes.every((n) => n.length === 1)).toBe(true);
    expect(notes.map((n) => n.velocity)).toEqual([0.8, 0.7, 0.8, 0.7, 0.8, 0.7, 0.8, 0.7]);
  });

  it('plays sixteen short notes at 1/16', () => {
    const notes = play({ rate: '1/16', gate: 'short' });

    expect(notes).toHaveLength(16);
    expect(notes.every((n) => n.length === 0.25)).toBe(true);
  });

  it('plays four long notes at 1/4', () => {
    const notes = play({ rate: '1/4', gate: 'long' });

    expect(notes).toHaveLength(4);
    expect(notes.every((n) => n.length === 4)).toBe(true);
  });

  it('counts the beats of 6/8', () => {
    const quarters = play({ rate: '1/4' }, '6/8');

    expect(quarters.map((n) => n.start)).toEqual([0, 4, 8]);
    expect(quarters.map((n) => n.velocity)).toEqual([0.8, 0.7, 0.7]);

    const eighths = play({ rate: '1/8' }, '6/8');

    expect(eighths.map((n) => n.velocity === 0.8)).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('counts the beats of 3/4', () => {
    const notes = play({}, '3/4');

    expect(notes.map((n) => n.start)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(notes.map((n) => n.velocity === 0.8)).toEqual([true, false, true, false, true, false]);
  });

  it('sends each slot to the tone its mode picks', () => {
    const notes = play({ mode: 'pedal' });

    expect(notes.map((n) => n.note.pitch)).toEqual([72, 76, 72, 79, 72, 76, 72, 79]);
  });

  it('repeats the same random notes for the same seed', () => {
    const tones = [72, 76, 79];
    const first = play({ mode: 'random' });

    expect(play({ mode: 'random' })).toEqual(first);
    expect(first.every((n) => tones.includes(n.note.pitch))).toBe(true);
  });

  it('picks the lowest tone when the generator gives 0', () => {
    const notes = arpeggiate({
      chord: c,
      meter: '4/4',
      settings: { ...DEFAULT_ARP, mode: 'random' },
      range,
      random: () => 0,
      riffRandom: seededRandom(5),
    });

    expect(notes.every((n) => n.note.pitch === 72)).toBe(true);
  });

  it('refuses a generator that leaves its range', () => {
    expect(() =>
      arpeggiate({
        chord: c,
        meter: '4/4',
        settings: { ...DEFAULT_ARP, mode: 'random' },
        range,
        random: () => 1,
        riffRandom: seededRandom(5),
      }),
    ).toThrow(RangeError);
  });

  describe('Euclidean hits', () => {
    const tones = arpTones(c, 1, range).map((t) => t.pitch);

    it('plays only the hit steps and picks tones by the note place', () => {
      const notes = play({ hits: 3 });

      expect(notes.map((n) => n.start)).toEqual([0, 6, 12]);
      expect(notes.map((n) => n.note.pitch)).toEqual([tones[0], tones[1], tones[2]]);
      expect(notes.map((n) => n.velocity)).toEqual([0.8, 0.7, 0.8]);
    });

    it('moves the hits later with rotate', () => {
      expect(play({ hits: 3, rotate: 1 }).map((n) => n.start)).toEqual([2, 8, 14]);
    });

    it('plays every step for hits all, whatever rotate says', () => {
      expect(play({ hits: 'all', rotate: 3 })).toEqual(play({}));
    });

    it('fits hits to a rate with fewer steps', () => {
      expect(play({ hits: 5, rate: '1/4' })).toHaveLength(4);
    });

    it('draws the Invent riff for the played notes', () => {
      const notes = play({ mode: 'invent', hits: 6 });
      const riff = inventRiff(seededRandom(5), 6);

      expect(notes.map((n) => tones.indexOf(n.note.pitch))).toEqual(
        Array.from({ length: 6 }, (_, i) => riffTone(riff, tones.length, i)),
      );
    });
  });

  describe('Invent', () => {
    const settings: ArpSettings = { ...DEFAULT_ARP, mode: 'invent', rate: '1/16' };
    const invent = (
      random: () => number,
      options: {
        settings?: Partial<ArpSettings>;
        meter?: '4/4' | '3/4';
        chord?: ScaleChord;
        riffSeed?: number;
      } = {},
    ): readonly ArpNote[] =>
      arpeggiate({
        chord: options.chord ?? c,
        meter: options.meter ?? '4/4',
        settings: { ...settings, ...options.settings },
        range,
        random,
        riffRandom: seededRandom(options.riffSeed ?? 5),
      });
    const pitches = (notes: readonly ArpNote[]): number[] => notes.map((n) => n.note.pitch);

    it('plays the same pitches whatever the per-bar generator gives', () => {
      expect(pitches(invent(seededRandom(1)))).toEqual(pitches(invent(seededRandom(2))));
    });

    it('starts on the lowest tone', () => {
      expect(invent(() => 0)[0]?.note.pitch).toBe(72);
    });

    it('plays a note on every slot in 3/4 at 1/4', () => {
      expect(invent(() => 0, { settings: { rate: '1/4' }, meter: '3/4' })).toHaveLength(3);
    });

    it('keeps the riff across chords with different tone counts', () => {
      const seed = 1;
      const riff = inventRiff(seededRandom(seed), 16);

      const indices = (chord: ScaleChord): number[] => {
        const tones = arpTones(chord, settings.octaves, range).map((t) => t.pitch);

        return pitches(invent(() => 0, { chord, riffSeed: seed })).map((p) =>
          tones.indexOf(midi(p)),
        );
      };

      const triad = indices(chordAt('C', 'triad', 1));
      const seventh = indices(chordAt('C', 'seventh', 1));

      expect(triad).toEqual(Array.from({ length: 16 }, (_, i) => riffTone(riff, 3, i)));
      expect(seventh).toEqual(Array.from({ length: 16 }, (_, i) => riffTone(riff, 4, i)));
      expect(triad).not.toEqual(seventh);
    });
  });
});
