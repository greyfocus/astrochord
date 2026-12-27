// Spec 4.2, written out again so that walking.ts is checked against the rules, not against itself.
import { describe, expect, test } from 'vitest';

import type { Chord, Key } from '$core/harmony';
import { SCALE_NAMES, SEMITONES_PER_OCTAVE, noteName, pitchClass, scaleChords } from '$core/theory';
import type { NoteName, ScaleName } from '$core/theory';
import type { Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';

import { HARD_NAME, KEYS, chordsOf } from './bass-fixtures';
import { keyScale as productScale } from './scale';
import { walkingLines } from './walking';

/** E0, the lowest root; roots lie in the octave from it, other notes up to D♯2. */
const LOWEST = 28;
const HIGHEST = 51;
const WIDEST_MOVE = 7;
const BARS: readonly { meter: Meter; notes: number }[] = [
  { meter: '4/4', notes: 4 },
  { meter: '3/4', notes: 3 },
];
const FEWEST_LINES_OUTSIDE = 3;
const FEWEST_LINES_INSIDE = 2;
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

const placeOf = (root: NoteName): number =>
  LOWEST +
  ((pitchClass(root) - (LOWEST % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) %
    SEMITONES_PER_OCTAVE);

interface Bar {
  readonly chord: Chord;
  readonly next: NoteName;
  readonly notes: number;
  readonly outsideNotes: boolean;
  /** The bar's scale: each pitch class in it, with its name. */
  readonly scale: ReadonlyMap<number, NoteName>;
  readonly keyScale: readonly NoteName[];
  /** The pitches the last note may have. */
  readonly endings: readonly number[];
}

const scaleOfKey = (key: Key): NoteName[] =>
  scaleChords(key.tonic, key.scale, 'triad').map((c) => c.notes[0]);

function scaleOfBar(key: Key, chord: Chord): ReadonlyMap<number, NoteName> {
  const letters = new Set(chord.notes.map((name) => name.charAt(0)));
  const others = scaleOfKey(key).filter((name) => !letters.has(name.charAt(0)));

  return new Map([...chord.notes, ...others].map((name) => [pitchClass(name), name]));
}

const inScale = (scale: Bar['scale'], pitch: number): boolean =>
  scale.has(pitch % SEMITONES_PER_OCTAVE);

function endingsOf(scale: Bar['scale'], next: NoteName, outsideNotes: boolean): number[] {
  const target = placeOf(next);
  const near = [-2, -1, 1, 2].filter((move) => {
    const pitch = target + move;
    const anyNote = outsideNotes && Math.abs(move) === 1;

    return pitch >= LOWEST && (anyNote || inScale(scale, pitch));
  });

  if (near.length > 0) return near.map((move) => target + move);

  let above = target + 1;

  while (!inScale(scale, above)) above += 1;

  return [above];
}

/** Whether a name of no accidental or one, other than the avoided ones, has the pitch class. */
function hasName(letter: string, pc: number): boolean {
  return ['', '#', 'b']
    .map((accidental) => `${letter}${accidental}`)
    .some((name) => !HARD_NAME.test(name) && pitchClass(noteName(name)) === pc);
}

/** 4.3 for a note outside the bar's scale that is written with an accidental. */
function keepsLetterRule(note: VoicedNote, bar: Bar): boolean {
  const pc = note.pitch % SEMITONES_PER_OCTAVE;
  const side = note.pitch < placeOf(bar.next) ? -1 : 1;
  const at = LETTERS.indexOf(bar.next.charAt(0)) + side;
  const neighbour = LETTERS[(at + LETTERS.length) % LETTERS.length] as string;

  if (note.name.charAt(0) === neighbour) return true;

  const natural = LETTERS.some((letter) => pitchClass(noteName(letter)) === pc);

  return !hasName(neighbour, pc) && !natural && bar.keyScale.includes(note.name);
}

function isNamedRight(note: VoicedNote, bar: Bar, last: boolean): boolean {
  const written = bar.scale.get(note.pitch % SEMITONES_PER_OCTAVE);

  if (written !== undefined) return note.name === written;

  return (
    last &&
    pitchClass(note.name) === note.pitch % SEMITONES_PER_OCTAVE &&
    !HARD_NAME.test(note.name) &&
    (note.name.length === 1 || keepsLetterRule(note, bar))
  );
}

/** Whether the note keeps the rule of its place in the bar. */
function fitsSlot(note: VoicedNote, place: number, bar: Bar): boolean {
  const [root] = bar.chord.notes;

  if (place === 0) return note.name === root && note.pitch === placeOf(root);

  if (place === bar.notes - 1) return bar.endings.includes(note.pitch);

  if (place === 2) return bar.chord.notes.includes(note.name);

  return inScale(bar.scale, note.pitch);
}

const mayMove = (from: number, to: number): boolean =>
  from !== to && Math.abs(to - from) <= WIDEST_MOVE;

/** How many lines the rules allow: the ways to reach each pitch, counted note by note. */
function lineCount({ chord, notes, scale, endings }: Bar): number {
  const [root] = chord.notes;
  const middle = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => LOWEST + i).filter(
    (pitch) => inScale(scale, pitch),
  );
  const chordNotes = middle.filter((pitch) =>
    chord.notes.some((name) => pitchClass(name) === pitch % SEMITONES_PER_OCTAVE),
  );
  const slots = [middle, ...(notes === 4 ? [chordNotes] : []), endings];
  let ways: readonly (readonly [number, number])[] = [[placeOf(root), 1]];

  for (const slot of slots) {
    ways = slot.map((to) => [
      to,
      ways.reduce((sum, [from, count]) => (mayMove(from, to) ? sum + count : sum), 0),
    ]);
  }

  return ways.reduce((sum, [, count]) => sum + count, 0);
}

function keepsRules(line: readonly VoicedNote[], bar: Bar): boolean {
  return (
    line.length === bar.notes &&
    line.every((note, place) => {
      const before = line[place - 1];

      return (
        note.pitch >= LOWEST &&
        note.pitch <= HIGHEST &&
        (before === undefined || mayMove(before.pitch, note.pitch)) &&
        fitsSlot(note, place, bar) &&
        isNamedRight(note, bar, place === bar.notes - 1)
      );
    })
  );
}

const written = (line: readonly VoicedNote[]): string =>
  line.map((note) => `${note.name}${String(note.pitch)}`).join(' ');

interface Pair {
  readonly key: Key;
  readonly chord: Chord;
  readonly scale: Bar['scale'];
  readonly keyScale: Bar['keyScale'];
  readonly next: Chord;
  readonly outsideNotes: boolean;
}

/** The broken rules of one chord before one next chord, in bars of both sizes. */
function faultsOfPair({ key, chord, scale, keyScale, next, outsideNotes }: Pair): string[] {
  const [root] = next.notes;
  const endings = endingsOf(scale, root, outsideNotes);
  const fewest = outsideNotes ? FEWEST_LINES_OUTSIDE : FEWEST_LINES_INSIDE;

  const ofKey = productScale(key);

  return BARS.flatMap(({ meter, notes }) => {
    const bar: Bar = { chord, next: root, notes, outsideNotes, scale, keyScale, endings };
    const lines = walkingLines({ key, chord, next, meter, outsideNotes, ofKey });
    const broken = lines.filter((line) => !keepsRules(line, bar)).map(written);

    const distinct = new Set(lines.map(written)).size;

    if (distinct < fewest) broken.push('too few lines');

    if (distinct !== lineCount(bar)) broken.push('not every legal line is listed');

    return broken.map(
      (fault) => `${key.tonic} ${key.scale}: ${chord.symbol} to ${next.symbol}, ${meter}: ${fault}`,
    );
  });
}

/** The broken rules of every bar this chord can be, before each of the next roots. */
function faultsOf(
  key: Key,
  chord: Chord,
  nextChords: readonly Chord[],
  outsideNotes: boolean,
): string[] {
  const scale = scaleOfBar(key, chord);
  const keyScale = scaleOfKey(key);

  return nextChords.flatMap((next) =>
    faultsOfPair({ key, chord, scale, keyScale, next, outsideNotes }),
  );
}

interface Case {
  readonly scale: ScaleName;
  readonly outsideNotes: boolean;
  readonly from: number;
}

function faultsInCase({ scale, outsideNotes, from }: Case): string[] {
  const keys = KEYS.filter((key) => key.scale === scale).slice(from, from + TONICS_PER_CASE);

  return keys.flatMap((key) => {
    const chords = chordsOf(key);
    // A line depends on the next chord's root alone.
    const nextChords = [...new Map(chords.map((c) => [c.notes[0], c])).values()];

    return chords.flatMap((chord) => faultsOf(key, chord, nextChords, outsideNotes));
  });
}

// Small cases, so that each stays well within the time limit when the gates run at once.
const TONICS_PER_CASE = 6;
const CASES: readonly Case[] = SCALE_NAMES.flatMap((scale) =>
  [true, false].flatMap((outsideNotes) =>
    [0, TONICS_PER_CASE].map((from) => ({ scale, outsideNotes, from })),
  ),
);

describe('walkingLines', () => {
  test.each(CASES)(
    'keeps every rule in $scale keys, outside notes $outsideNotes, from tonic $from',
    (testCase) => {
      expect(faultsInCase(testCase).slice(0, 5)).toEqual([]);
    },
  );
});
