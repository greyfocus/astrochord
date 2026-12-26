import { describe, expect, test } from 'vitest';

import type { Key } from '$core/harmony';
import { SCALE_NAMES, SEMITONES_PER_OCTAVE, midi, noteName, pitchClass } from '$core/theory';
import type { NoteName, ScaleName } from '$core/theory';

import { HARD_NAME, KEYS, chordNamed, chordsOf } from './bass-fixtures';
import { BASS_REGISTER, rootPitch } from './register';
import { barScale, keyScale, spelled } from './scale';
import type { SpellingContext } from './scale';

const C_MAJOR: Key = { tonic: noteName('C'), scale: 'major' };
const D_MAJOR: Key = { tonic: noteName('D'), scale: 'major' };
const DB_MAJOR: Key = { tonic: noteName('Db'), scale: 'major' };

/** A half step and a whole step either side of a root. */
const STEPS_AROUND = [-2, -1, 1, 2];

/** The name of the note `from` semitones from the next root. */
function nameNear(key: Key, chord: string, next: string, from: number): NoteName {
  return spelled(midi(rootPitch(noteName(next)) + SEMITONES_PER_OCTAVE + from), {
    scale: barScale(key, chordNamed(key, chord)),
    keyScale: keyScale(key),
    next: noteName(next),
  });
}

/** The keys of one scale. Each scale is a test of its own, to stay well inside a test's time on CI. */
const keysOf = (scale: ScaleName): readonly Key[] => KEYS.filter((key) => key.scale === scale);

/** The hard names written over one chord that leads to one root, outside the bar's scale. */
function hardNamesBefore(context: SpellingContext): readonly NoteName[] {
  const { scale, next } = context;
  const names = STEPS_AROUND.map((from) => rootPitch(next) + from)
    .filter((pitch) => pitch >= BASS_REGISTER.low)
    .map((pitch) => spelled(midi(pitch), context));

  return names.filter((name) => !scale.includes(name) && HARD_NAME.test(name));
}

function hardNamesIn(key: Key): readonly NoteName[] {
  const chords = chordsOf(key);
  const roots = [...new Set(chords.map((c) => c.notes[0]))];
  const ofKey = keyScale(key);

  return chords.flatMap((chord) => {
    const scale = barScale(key, chord, ofKey);

    return roots.flatMap((next) => hardNamesBefore({ scale, keyScale: ofKey, next }));
  });
}

describe('barScale', () => {
  test('puts the chord’s notes in place of the scale notes of the same letter', () => {
    const scale = barScale(C_MAJOR, chordNamed(C_MAJOR, 'Fm'));

    expect([...scale].sort()).toEqual(['Ab', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(scale.slice(0, 3)).toEqual(['F', 'Ab', 'C']);
  });

  test.each(SCALE_NAMES)('gives seven different keys for every chord in %s', (name) => {
    for (const key of keysOf(name)) {
      const ofKey = keyScale(key);

      for (const chord of chordsOf(key)) {
        const scale = barScale(key, chord, ofKey);

        expect(scale).toHaveLength(7);
        expect(new Set(scale.map(pitchClass)).size).toBe(7);
      }
    }
  });
});

describe('spelled', () => {
  test.each([
    ['up to D', 'D', -1, 'C#'],
    ['down to D', 'D', 1, 'Eb'],
    ['up to E', 'E', -1, 'D#'],
    ['down to F', 'F', 1, 'Gb'],
    ['down to C', 'C', 1, 'Db'],
    ['up to Bbb', 'Bbb', -1, 'Ab'],
    ['up to Cb', 'Cb', -1, 'Bb'],
  ])('over C in C major, %s', (_, next, from, name) => {
    expect(nameNear(C_MAJOR, 'C', next, from)).toBe(name);
  });

  test('writes the natural note instead of E♯', () => {
    expect(nameNear(D_MAJOR, 'D', 'F#', -1)).toBe('F');
  });

  test('takes the key’s spelling where the pitch has no natural name', () => {
    expect(nameNear(DB_MAJOR, 'Db', 'Bbb', 1)).toBe('Bb');
  });

  test('throws for a pitch that nothing names', () => {
    const context = { scale: [], keyScale: [], next: noteName('C') };

    expect(() => spelled(midi(30), context)).toThrow(/No name/);
  });

  test.each(SCALE_NAMES)('never writes a hard name outside the bar’s scale in %s', (name) => {
    expect(keysOf(name)).not.toEqual([]);
    expect(keysOf(name).flatMap(hardNamesIn)).toEqual([]);
  });
});
