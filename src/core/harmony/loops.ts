import { pick, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { SEMITONES_PER_OCTAVE, pitchClass } from '$core/theory';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';

import { GROUP_WEIGHTS, MOVE_GROUPS, classify, scaleNotesOf } from './moves';
import type { Move } from './moves';
import { sameChord, suggestionsFrom } from './next';
import { palette, resolveChord } from './palette';
import type { Chord, ChordRef, Key } from './types';

export type LoopLength = 2 | 4 | 8;

export const FOUR_CHORDS = 4;
export const EIGHT_CHORDS = 8;

/** One four-chord loop in this many starts at a chord other than the home chord. */
const ONE_TURNED_IN = 3;

/** The note that sets a mode apart from plain major or minor, in semitones above the home note. */
const MODE_NOTES: Readonly<Partial<Record<ScaleName, number>>> = {
  dorian: 9,
  mixolydian: 10,
  lydian: 6,
  phrygian: 1,
};

/** The moves the loops of one key and kind are made of, each classified once. */
interface Moves {
  readonly home: Chord;
  /** The suggestions after a chord, never the home chord or a diminished triad. */
  readonly after: (from: Chord) => readonly Move[];
  /** Those of them that lead home strongly, so that a loop can end there. */
  readonly closing: (from: Chord) => readonly Move[];
  /** The scale's own chords that lead home strongly. */
  readonly ownClosing: readonly Chord[];
}

/** A loop that could be drawn; an eight-chord one is its four chords, then `other` for the last. */
interface Loop {
  readonly four: readonly Chord[];
  readonly other?: Chord;
  readonly chance: number;
}

function movesOf(key: Key, kind: ChordKind): Moves {
  const scaleNotes = scaleNotesOf(key);
  const { diatonic, borrowed } = palette(key, kind);
  const home = resolveChord(key, { degree: 1, borrowed: false, seventh: kind === 'seventh' });
  const usable = [...diatonic, ...borrowed].filter(
    (chord) => !sameChord(chord, home) && chord.quality !== 'diminished',
  );
  const leadsHome = new Set(
    usable.filter((chord) => classify(scaleNotes, chord, home).group === 'strong'),
  );
  const suggestions = new Map(
    [home, ...usable].map((from) => [from, suggestionsFrom(scaleNotes, usable, from)]),
  );
  const after = (from: Chord): readonly Move[] => suggestions.get(from) ?? [];

  return {
    home,
    after,
    closing: (from) => after(from).filter((move) => leadsHome.has(move.to)),
    ownClosing: [...leadsHome].filter((chord) => !chord.ref.borrowed),
  };
}

/** The chance today's dice give each of these moves: a group by its weight, then one of its chords. */
function chances(moves: readonly Move[]): readonly { chord: Chord; chance: number }[] {
  const groups = MOVE_GROUPS.map((group) => ({
    weight: GROUP_WEIGHTS[group],
    members: moves.filter((move) => move.group === group),
  })).filter(({ members }) => members.length > 0);
  const total = groups.reduce((sum, { weight }) => sum + weight, 0);

  return groups.flatMap(({ weight, members }) =>
    members.map((move) => ({ chord: move.to, chance: weight / total / members.length })),
  );
}

/** Whether a group of four has at most one borrowed chord, so the scale is still heard. */
const staysInScale = (four: readonly Chord[]): boolean =>
  four.filter((chord) => chord.ref.borrowed).length <= 1;

function fourLoops(moves: Moves): readonly Loop[] {
  return chances(moves.after(moves.home))
    .flatMap((second) =>
      chances(moves.after(second.chord)).flatMap((third) =>
        chances(moves.closing(third.chord)).map((last) => ({
          four: [moves.home, second.chord, third.chord, last.chord],
          chance: second.chance * third.chance * last.chance,
        })),
      ),
    )
    .filter(({ four }) => staysInScale(four));
}

/** Each four, then the same again with each other last chord that may follow and leads home. */
function eightLoops(moves: Moves): readonly Loop[] {
  return fourLoops(moves).flatMap(({ four, chance }) => {
    const [, , third, last] = four as readonly [Chord, Chord, Chord, Chord];
    const others = chances(moves.closing(third).filter((move) => move.to !== last));
    const firstThree = four.slice(0, -1);

    return others
      .filter((other) => staysInScale([...firstThree, other.chord]))
      .map((other) => ({ four, other: other.chord, chance: chance * other.chance }));
  });
}

const twoLoops = (moves: Moves): readonly Loop[] =>
  moves.ownClosing.map((chord) => ({ four: [moves.home, chord], chance: 1 }));

const LOOPS: Readonly<Record<LoopLength, (moves: Moves) => readonly Loop[]>> = {
  2: twoLoops,
  4: fourLoops,
  8: eightLoops,
};

/** Whether a loop sounds like its scale: in a mode, one of its own chords has the mode's note. */
function colourTest(key: Key, home: Chord): (loop: Loop) => boolean {
  const above = MODE_NOTES[key.scale];

  if (above === undefined) return () => true;

  const note = ((pitchClass(key.tonic) + above) % SEMITONES_PER_OCTAVE) as PitchClass;
  const has = (chord: Chord): boolean =>
    chord !== home && !chord.ref.borrowed && chord.notes.some((each) => pitchClass(each) === note);

  return ({ four, other }) => four.some(has) || (other !== undefined && has(other));
}

/** The same circle, entered at another of its chords one time in three. */
function turned(chords: readonly Chord[], random: Random): readonly Chord[] {
  if (random() >= 1 / ONE_TURNED_IN) return chords;

  const start = pick(
    random,
    chords.slice(1).map((_, i) => i + 1),
  );

  return [...chords.slice(start), ...chords.slice(0, start)];
}

/** Every loop of one key, kind and length that keeps the rules, with its chance. */
export function listLoops(key: Key, kind: ChordKind, length: LoopLength): readonly Loop[] {
  const moves = movesOf(key, kind);

  return LOOPS[length](moves).filter(colourTest(key, moves.home));
}

/** The loops of one key, kind and length, listed once: each call of the result draws one. */
export function loopDrawer(
  key: Key,
  kind: ChordKind,
  length: LoopLength,
): (random: Random) => readonly ChordRef[] {
  const loops = listLoops(key, kind, length);

  return (random) => {
    const { four, other } = weightedPick(random, loops, (loop) => loop.chance);
    const chords = other === undefined ? four : [...four, ...four.slice(0, -1), other];
    const entered = length === FOUR_CHORDS ? turned(chords, random) : chords;

    return entered.map((chord) => chord.ref);
  };
}

/** A loop by the rules of the New idea dice, spec section 4. Throws a RangeError when the key and kind have no such loop. */
export function ideaLoop(
  key: Key,
  kind: ChordKind,
  length: LoopLength,
  random: Random,
): readonly ChordRef[] {
  return loopDrawer(key, kind, length)(random);
}
