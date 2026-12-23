import { describe, expect, test } from 'vitest';

import { palette } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import {
  CHORD_KINDS,
  PITCH_CLASSES,
  SCALE_NAMES,
  SEMITONES_PER_OCTAVE,
  midi,
  noteName,
  pitchClass,
  tonicOf,
} from '$core/theory';
import type { MidiRange } from '$core/theory';

import { bassLine } from './line';
import type { BassLineInput } from './line';
import { BASS_REGISTER, rootPitch } from './register';
import { BASS_SEED, DEFAULT_BASS } from './types';
import type { BassNote, BassSettings } from './types';

const C_MAJOR: Key = { tonic: noteName('C'), scale: 'major' };
const WIDE: MidiRange = { low: midi(28), high: midi(84) };
const OCTAVE_EIGHTHS: BassSettings = { ...DEFAULT_BASS, pattern: 'octaves', rhythm: 'eighths' };

const [C] = palette(C_MAJOR, 'triad').diatonic as readonly [Chord];
const B_DIMINISHED = palette(C_MAJOR, 'triad').diatonic[6] as Chord;

function line(over: Partial<BassLineInput>): readonly (readonly BassNote[])[] {
  return bassLine({
    key: C_MAJOR,
    chords: [C],
    meter: '4/4',
    settings: DEFAULT_BASS,
    range: WIDE,
    seed: BASS_SEED,
    ...over,
  });
}

const pitches = (bar: readonly BassNote[]): number[] => bar.map((n) => n.note.pitch);
const names = (bar: readonly BassNote[]): string[] => bar.map((n) => n.note.name);

const KEYS: readonly Key[] = SCALE_NAMES.flatMap((scale) =>
  PITCH_CLASSES.map((pc) => ({ tonic: tonicOf(pc, scale), scale })),
);

function chordsOf(key: Key): readonly Chord[] {
  return CHORD_KINDS.flatMap((kind) => {
    const { diatonic, borrowed } = palette(key, kind);

    return [...diatonic, ...borrowed];
  });
}

describe('bassLine', () => {
  test('plays C in Octaves and Eighths', () => {
    const [bar = []] = line({ settings: OCTAVE_EIGHTHS });

    expect(pitches(bar)).toEqual([36, 48, 36, 48, 36, 48, 36, 48]);
    expect(names(bar)).toEqual(Array.from({ length: 8 }, () => 'C'));
    expect(bar.map((n) => n.step)).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
    expect(bar.map((n) => n.length)).toEqual(Array.from({ length: 8 }, () => 2));
  });

  test('gives a diminished chord its own fifth, above the root', () => {
    const [bar = []] = line({
      chords: [B_DIMINISHED],
      settings: { ...DEFAULT_BASS, pattern: 'root-fifth' },
    });

    expect(pitches(bar)).toEqual([35, 35, 41, 41]);
    expect(names(bar)).toEqual(['B', 'B', 'F', 'F']);
  });

  test('accents the first note of each bar', () => {
    const bars = line({ chords: [C, B_DIMINISHED] });

    expect(bars).toHaveLength(2);

    for (const bar of bars) {
      expect(bar.map((n) => n.velocity)).toEqual([0.85, 0.7, 0.7, 0.7]);
    }
  });

  test('moves up whole octaves for a sound that starts higher', () => {
    const low = line({ settings: OCTAVE_EIGHTHS });
    const high = line({ settings: OCTAVE_EIGHTHS, range: { low: midi(48), high: midi(96) } });

    expect(high.map(pitches)).toEqual(low.map((bar) => pitches(bar).map((p) => p + 24)));
  });

  test('keeps every chord of every key in the register, on its own root and fifth', () => {
    for (const key of KEYS) {
      const chords = chordsOf(key);
      const settings: BassSettings = { ...DEFAULT_BASS, pattern: 'root-fifth' };
      const fifths = line({ key, chords, settings });
      const octaves = line({ key, chords, settings: OCTAVE_EIGHTHS });

      chords.forEach((chord, index) => {
        const [root, , fifth] = chord.notes;
        const notes = [...(fifths[index] ?? []), ...(octaves[index] ?? [])];

        expect(fifths[index]?.[0]?.note).toEqual({ name: root, pitch: rootPitch(root) });
        expect(new Set(notes.map((n) => n.note.name))).toEqual(new Set([root, fifth]));

        for (const { note } of notes) {
          expect(note.pitch).toBeGreaterThanOrEqual(BASS_REGISTER.low);
          expect(note.pitch).toBeLessThanOrEqual(BASS_REGISTER.high);
          expect(note.pitch % SEMITONES_PER_OCTAVE).toBe(pitchClass(note.name));
        }

        const low = rootPitch(root);
        const above = (bar: readonly BassNote[], name: string): number[] =>
          pitches(bar.filter((n) => n.note.name === name && n.note.pitch !== low)).map(
            (pitch) => pitch - low,
          );
        const toFifth = above(fifths[index] ?? [], fifth);
        const toOctave = above(octaves[index] ?? [], root);

        expect(toFifth.length).toBeGreaterThan(0);
        expect(toOctave.length).toBeGreaterThan(0);

        for (const interval of toFifth) {
          expect(interval).toBeGreaterThan(0);
          expect(interval).toBeLessThan(SEMITONES_PER_OCTAVE);
        }

        for (const interval of toOctave) expect(interval).toBe(SEMITONES_PER_OCTAVE);
      });
    }
  });

  test('gives no bars for no chords', () => {
    expect(line({ chords: [] })).toEqual([]);
  });

  test('does not write Walking lines yet', () => {
    expect(() => line({ settings: { ...DEFAULT_BASS, pattern: 'walking' } })).toThrow(/Walking/);
  });
});
