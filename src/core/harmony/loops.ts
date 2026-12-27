import { pick, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { SEMITONES_PER_OCTAVE, pitchClass } from '$core/theory';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';

import { GROUP_WEIGHTS, MOVE_GROUPS, groupOf } from './moves';
import type { MoveGroup } from './moves';
import { sameChord } from './next';
import { palette } from './palette';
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

/** A chord that may come next, with the chance today's dice give it among the others that may. */
interface Choice {
  readonly chord: Chord;
  readonly group: MoveGroup;
  readonly chance: number;
}

/** A chord that may end a loop, with the choices there are in its place. */
interface Ending extends Choice {
  readonly others: readonly Choice[];
}

/** The moves the loops of one key and kind are made of, each worked out once. */
interface Moves {
  readonly home: Chord;
  /** Every other chord a loop may have. */
  readonly chords: readonly Chord[];
  /** The suggestions after a chord, never the home chord or a diminished triad. */
  readonly after: (from: Chord) => readonly Choice[];
  /** Those of them that lead home strongly, so that a loop can end there. */
  readonly closing: (from: Chord) => readonly Ending[];
  /** The scale's own chords that lead home strongly. */
  readonly ownClosing: readonly Chord[];
}

/** A loop that could be drawn; an eight-chord one is its four chords, then `other` for the last. */
interface Loop {
  readonly four: readonly Chord[];
  readonly other?: Chord;
  readonly chance: number;
}

/** The choices with the chances today's dice give them: a group by its weight, then one of its chords. */
function weighed(choices: readonly Omit<Choice, 'chance'>[]): readonly Choice[] {
  const groups = MOVE_GROUPS.map((group) => ({
    weight: GROUP_WEIGHTS[group],
    members: choices.filter((choice) => choice.group === group),
  })).filter(({ members }) => members.length > 0);
  const total = groups.reduce((sum, { weight }) => sum + weight, 0);

  return groups.flatMap(({ weight, members }) =>
    members.map(({ chord, group }) => ({ chord, group, chance: weight / total / members.length })),
  );
}

/** Weighed here, once: many fours share their last two chords. */
const endingsOf = (lasts: readonly Choice[]): readonly Ending[] =>
  weighed(lasts).map((last) => ({
    ...last,
    others: weighed(lasts.filter(({ chord }) => chord !== last.chord)),
  }));

function movesOf(key: Key, kind: ChordKind): Moves {
  const { diatonic, borrowed } = palette(key, kind);
  const [home, ...others] = diatonic as readonly [Chord, ...Chord[]];
  const usable = [...others, ...borrowed].filter((chord) => chord.quality !== 'diminished');
  const leadsHome = new Set(usable.filter((chord) => groupOf(chord, home) === 'strong'));
  const suggestions = (from: Chord) =>
    usable.flatMap((chord) => {
      const group = sameChord(chord, from) ? null : groupOf(from, chord);

      return group === null ? [] : [{ chord, group }];
    });
  const after = new Map([home, ...usable].map((from) => [from, weighed(suggestions(from))]));
  const closing = new Map(
    [...after].map(([from, choices]) => {
      const lasts = choices.filter(({ chord }) => leadsHome.has(chord));

      return [from, endingsOf(lasts)];
    }),
  );

  return {
    home,
    chords: usable,
    after: (from) => after.get(from) ?? [],
    closing: (from) => closing.get(from) ?? [],
    ownClosing: [...leadsHome].filter((chord) => !chord.ref.borrowed),
  };
}

/** Whether a group of four has at most one borrowed chord, so the scale is still heard. */
const staysInScale = (four: readonly Chord[]): boolean =>
  four.filter((chord) => chord.ref.borrowed).length <= 1;

function fourLoops({ home, after, closing }: Moves): readonly (Loop & Pick<Ending, 'others'>)[] {
  return after(home).flatMap((second) =>
    after(second.chord).flatMap((third) =>
      closing(third.chord)
        .map((last) => ({
          four: [home, second.chord, third.chord, last.chord],
          chance: second.chance * third.chance * last.chance,
          others: last.others,
        }))
        .filter(({ four }) => staysInScale(four)),
    ),
  );
}

/** Each four, then the same again with each other last chord that may follow and leads home. */
function eightLoops(moves: Moves): readonly Loop[] {
  return fourLoops(moves).flatMap(({ four, chance, others }) => {
    const mayBorrow = !four.slice(0, -1).some((chord) => chord.ref.borrowed);

    return others
      .filter(({ chord }) => mayBorrow || !chord.ref.borrowed)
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
function colourTest(key: Key, { chords }: Moves): (loop: Loop) => boolean {
  const above = MODE_NOTES[key.scale];

  if (above === undefined) return () => true;

  const note = ((pitchClass(key.tonic) + above) % SEMITONES_PER_OCTAVE) as PitchClass;
  const colourful = new Set(
    chords.filter(
      ({ ref, notes }) => !ref.borrowed && notes.some((each) => pitchClass(each) === note),
    ),
  );

  return ({ four, other }) =>
    four.some((chord) => colourful.has(chord)) || (other !== undefined && colourful.has(other));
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

  return LOOPS[length](moves).filter(colourTest(key, moves));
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
