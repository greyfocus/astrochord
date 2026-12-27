import { SEMITONES_PER_OCTAVE, pitchClass, scaleChords } from '$core/theory';
import type { Degree, NoteName, PitchClass } from '$core/theory';

import type { Chord, Key } from './types';

export type MoveGroup = 'strong' | 'smooth' | 'twist';

export const MOVE_GROUPS: readonly MoveGroup[] = ['strong', 'smooth', 'twist'];

/** How likely the dice are to draw each group of suggestions, when it has a chord. */
export const GROUP_WEIGHTS: Readonly<Record<MoveGroup, number>> = {
  strong: 4,
  smooth: 2,
  twist: 1,
};

export type MoveKind =
  'same' | 'borrowed' | 'deceptive' | 'home' | 'falling-fifth' | 'shared' | 'step' | 'leap';

export type Cadence = 'perfect' | 'plagal' | 'deceptive';

export interface Move {
  readonly from: Chord;
  readonly to: Chord;
  readonly group: MoveGroup | null;
  readonly kind: MoveKind;
  readonly cadence: Cadence | null;
  /** The notes of `to` that `from` has, in `to`'s order. */
  readonly kept: readonly NoteName[];
  /** The notes of `from` that `to` lacks. */
  readonly left: readonly NoteName[];
  /** The notes of `to` that `from` lacks. */
  readonly arrived: readonly NoteName[];
  /** The notes of `to` outside the key's scale. */
  readonly outside: readonly NoteName[];
}

/** A root that falls a fifth: seven semitones down, as pitch classes. */
const FALLING_FIFTH = 7;

/** Roots this many semitones apart or fewer are a step. */
const STEP_LIMIT = 2;

const TONIC_DEGREE: Degree = 1;
const SUBDOMINANT_DEGREE: Degree = 4;
const DOMINANT_DEGREE: Degree = 5;
/** The degree a deceptive cadence lands on instead of the tonic. */
const SUBMEDIANT_DEGREE: Degree = 6;

type Rule = readonly [(from: Chord, to: Chord) => boolean, MoveKind, MoveGroup | null];

const root = (chord: Chord): PitchClass => pitchClass(chord.notes[0]);

const classes = (chord: Chord): readonly PitchClass[] => chord.notes.map(pitchClass);

const isOwn = (chord: Chord, degree: Degree): boolean =>
  !chord.ref.borrowed && chord.degree === degree;

const isDominant = (chord: Chord): boolean =>
  chord.degree === DOMINANT_DEGREE &&
  (chord.quality === 'major' || chord.quality === 'dominant-seventh');

/** Semitones from one pitch class up to the other, from 0 to 11. */
const semitonesUp = (from: PitchClass, to: PitchClass): number =>
  (to - from + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;

const fallsFifth = (from: Chord, to: Chord): boolean =>
  semitonesUp(root(to), root(from)) === FALLING_FIFTH;

const isSame = (from: Chord, to: Chord): boolean => {
  const fromClasses = classes(from);
  const toClasses = classes(to);

  return (
    root(from) === root(to) &&
    fromClasses.length === toClasses.length &&
    toClasses.every((pc) => fromClasses.includes(pc))
  );
};

const shares = (from: Chord, to: Chord): boolean => {
  const fromClasses = classes(from);

  return classes(to).some((pc) => fromClasses.includes(pc));
};

const isStep = (from: Chord, to: Chord): boolean => {
  const apart = semitonesUp(root(from), root(to));

  return Math.min(apart, SEMITONES_PER_OCTAVE - apart) <= STEP_LIMIT;
};

/** The first rule that matches wins. */
const RULES: readonly Rule[] = [
  [isSame, 'same', null],
  [(_from, to) => to.ref.borrowed, 'borrowed', 'twist'],
  [(from, to) => isDominant(from) && isOwn(to, SUBMEDIANT_DEGREE), 'deceptive', 'twist'],
  [(from, to) => isOwn(to, TONIC_DEGREE) && from.harmonicFunction !== 'tonic', 'home', 'strong'],
  [fallsFifth, 'falling-fifth', 'strong'],
  [shares, 'shared', 'smooth'],
  [isStep, 'step', null],
];

const LEAP_RULE: Rule = [() => true, 'leap', null];

function cadenceOf(kind: MoveKind, from: Chord): Cadence | null {
  if (kind === 'deceptive') return 'deceptive';

  if (kind !== 'home') return null;

  if (isDominant(from)) return 'perfect';

  return from.degree === SUBDOMINANT_DEGREE ? 'plagal' : null;
}

/** The pitch classes of the key's own scale. */
export function scaleNotesOf(key: Key): readonly PitchClass[] {
  return scaleChords(key.tonic, key.scale, 'triad').map(({ notes }) => pitchClass(notes[0]));
}

const ruleOf = (from: Chord, to: Chord): Rule =>
  RULES.find(([test]) => test(from, to)) ?? LEAP_RULE;

/** The group of a move alone: far less work than all that `classify` says of it. */
export function groupOf(from: Chord, to: Chord): MoveGroup | null {
  const [, , group] = ruleOf(from, to);

  return group;
}

/** Classifies a move with the key's scale notes already worked out. */
export function classify(scaleNotes: readonly PitchClass[], from: Chord, to: Chord): Move {
  const [, kind, group] = ruleOf(from, to);
  const fromClasses = classes(from);
  const toClasses = classes(to);
  const inFrom = (note: NoteName): boolean => fromClasses.includes(pitchClass(note));
  const inTo = (note: NoteName): boolean => toClasses.includes(pitchClass(note));

  return {
    from,
    to,
    group,
    kind,
    cadence: cadenceOf(kind, from),
    kept: to.notes.filter(inFrom),
    left: from.notes.filter((note) => !inTo(note)),
    arrived: to.notes.filter((note) => !inFrom(note)),
    outside: to.notes.filter((note) => !scaleNotes.includes(pitchClass(note))),
  };
}

export function describeMove(key: Key, from: Chord, to: Chord): Move {
  return classify(scaleNotesOf(key), from, to);
}
