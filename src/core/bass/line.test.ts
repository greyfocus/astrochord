import { describe, expect, test } from 'vitest';

import { palette } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import { SEMITONES_PER_OCTAVE, midi, noteName, pitchClass } from '$core/theory';
import type { MidiRange } from '$core/theory';

import { KEYS, chordsOf } from './bass-fixtures';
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
});

const WALKING: BassSettings = { ...DEFAULT_BASS, pattern: 'walking' };
const SEEDS = Array.from({ length: 20 }, (_, n) => n + 1);

const diatonic = palette(C_MAJOR, 'triad').diatonic;
const [I, ii, iii, IV, V, vi, vii] = diatonic as readonly [
  Chord,
  Chord,
  Chord,
  Chord,
  Chord,
  Chord,
  Chord,
];
const borrowed = palette(C_MAJOR, 'triad').borrowed[0] as Chord;

const walked = (over: Partial<BassLineInput>): readonly (readonly BassNote[])[] =>
  line({ settings: WALKING, ...over });

/** How far the bar's last note lies from the place of the root it leads to. */
function distance(bar: readonly BassNote[] | undefined, next: Chord): number {
  return Math.abs((bar?.at(-1)?.note.pitch ?? 0) - rootPitch(next.notes[0]));
}

describe('bassLine, Walking', () => {
  test.each([
    ['4/4', [0, 4, 8, 12], [4, 4, 4, 4]],
    ['3/4', [0, 4, 8], [4, 4, 4]],
    ['6/8', [0, 4, 6, 10], [4, 2, 4, 2]],
  ] as const)('plays its own rhythm in %s', (meter, steps, lengths) => {
    const [bar = []] = walked({ meter, settings: { ...WALKING, rhythm: 'held' } });

    expect(bar.map((n) => n.step)).toEqual(steps);
    expect(bar.map((n) => n.length)).toEqual(lengths);
    expect(bar.map((n) => n.velocity)).toEqual([0.85, ...steps.slice(1).map(() => 0.7)]);
  });

  test('the same seed gives the same line', () => {
    const chords = [I, vi, IV, V];

    expect(walked({ chords, seed: 7 })).toEqual(walked({ chords, seed: 7 }));
  });

  test('other seeds give other lines', () => {
    const lines = SEEDS.map((seed) => JSON.stringify(walked({ chords: [I, V], seed })));

    expect(new Set(lines).size).toBeGreaterThan(1);
  });

  test('two bars of one chord can differ', () => {
    const differ = SEEDS.map((seed) => {
      const [first, second] = walked({ chords: [I, I], seed });

      return JSON.stringify(first) !== JSON.stringify(second);
    });

    expect(differ).toContain(true);
  });

  test('the last bar leads into the first', () => {
    for (const seed of SEEDS) {
      const bars = walked({ chords: [IV, I, ii], seed });

      expect(distance(bars[2], IV)).toBeGreaterThan(0);
      expect(distance(bars[2], IV)).toBeLessThanOrEqual(2);
    }
  });

  test('one chord leads back to itself', () => {
    for (const seed of SEEDS) {
      const [bar] = walked({ chords: [V], seed });

      expect(distance(bar, V)).toBeGreaterThan(0);
      expect(distance(bar, V)).toBeLessThanOrEqual(2);
    }
  });

  test('keeps to the scale with Outside notes off', () => {
    const settings: BassSettings = { ...WALKING, outsideNotes: false };

    for (const seed of SEEDS) {
      const bars = walked({ chords: [I, ii, V], settings, seed });

      for (const name of bars.flatMap(names)) expect(name).toMatch(/^[A-G]$/);
    }
  });

  test('can end a bar outside the scale with Outside notes on', () => {
    const endings = SEEDS.flatMap((seed) =>
      walked({ chords: [I, ii, V], seed }).map((bar) => bar.at(-1)?.note.name),
    );

    expect(endings.some((name) => !/^[A-G]$/.test(name ?? ''))).toBe(true);
  });

  test('moves up whole octaves for a sound that starts higher', () => {
    const chords = [I, IV];
    const low = walked({ chords });
    const high = walked({ chords, range: { low: midi(48), high: midi(96) } });

    expect(high.map(pitches)).toEqual(low.map((bar) => pitches(bar).map((p) => p + 24)));
  });

  const LOOP = [I, vi, ii, V, iii, IV, vii, borrowed];

  // The bars listed are those whose place did not change and that do not stand before a change.
  test.each([
    ['one added at the end', [...LOOP, I], [0, 1, 2, 3, 4, 5, 6]],
    ['one inserted', [I, vi, ii, I, V, iii, IV, vii, borrowed], [0, 1]],
    ['one removed', [I, vi, ii, iii, IV, vii, borrowed], [0, 1]],
    ['one moved', [I, vi, V, iii, IV, ii, vii, borrowed], [0, 6, 7]],
    ['the last two swapped', [I, vi, ii, V, iii, IV, borrowed, vii], [0, 1, 2, 3, 4]],
    ['the first replaced', [IV, vi, ii, V, iii, IV, vii, borrowed], [1, 2, 3, 4, 5, 6]],
  ])('with %s, keeps the other bars', (_, chords, kept) => {
    for (const seed of SEEDS) {
      const before = walked({ chords: LOOP, seed });
      const after = walked({ chords, seed });

      for (const bar of kept) expect(after[bar]).toEqual(before[bar]);
    }
  });
});
