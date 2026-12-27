import type { Key } from '$core/harmony';
import { weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { SEMITONES_PER_OCTAVE, midi, pitchClass } from '$core/theory';
import type { NoteName } from '$core/theory';
import { step, stepCount } from '$core/time';
import type { Meter } from '$core/time';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import type { Spot } from './hits';
import { BASS_REGISTER, rootPitch } from './register';
import { barScale, spelled } from './scale';
import type { SpellingContext } from './scale';

const TWO_STEPS = stepCount(2);
const FOUR_STEPS = stepCount(4);

const FOUR_FOUR: readonly Spot[] = [
  { step: step(0), length: FOUR_STEPS },
  { step: step(4), length: FOUR_STEPS },
  { step: step(8), length: FOUR_STEPS },
  { step: step(12), length: FOUR_STEPS },
];

/** Walking's own rhythm: one note a beat, long and short in 6/8. */
export const WALKING_SPOTS: Readonly<Record<Meter, readonly Spot[]>> = {
  '4/4': FOUR_FOUR,
  '3/4': FOUR_FOUR.slice(0, -1),
  '6/8': [
    { step: step(0), length: FOUR_STEPS },
    { step: step(4), length: TWO_STEPS },
    { step: step(6), length: FOUR_STEPS },
    { step: step(10), length: TWO_STEPS },
  ],
};

/** A fifth: the widest move from one note of a bar to the next. */
const WIDEST_MOVE = 7;
const HALF_STEP = 1;
const WHOLE_STEP = 2;
/** Where the last note may lie from the next root: a whole or a half step either side. */
const APPROACHES = [-WHOLE_STEP, -HALF_STEP, HALF_STEP, WHOLE_STEP];

/** Every note of the register that is in the scale, from the lowest up. */
function registerNotes(scale: readonly NoteName[]): readonly VoicedNote[] {
  const { low, high } = BASS_REGISTER;

  return Array.from({ length: high - low + 1 }, (_, i) => midi(low + i)).flatMap((pitch) => {
    const name = scale.find((n) => pitchClass(n) === pitch % SEMITONES_PER_OCTAVE);

    return name === undefined ? [] : [{ name, pitch }];
  });
}

export interface WalkingInput {
  readonly key: Key;
  readonly chord: VoicedChord;
  readonly next: VoicedChord;
  readonly meter: Meter;
  readonly outsideNotes: boolean;
  /** The names of the key's scale. */
  readonly ofKey: readonly NoteName[];
}

/** The notes that may end the bar, leading into the next chord's root. */
function approaches(context: SpellingContext, outsideNotes: boolean): readonly VoicedNote[] {
  const { scale, next } = context;
  const target = rootPitch(next);

  const near = APPROACHES.flatMap((move) => {
    if (target + move < BASS_REGISTER.low) return [];

    const pitch = midi(target + move);
    const name = spelled(pitch, context);
    const outside = outsideNotes && Math.abs(move) === HALF_STEP;

    return outside || scale.includes(name) ? [{ name, pitch }] : [];
  });

  if (near.length > 0) return near;

  // Only the lowest roots come here: the scale has nothing within a step.
  return registerNotes(scale)
    .filter((note) => note.pitch > target)
    .slice(0, 1);
}

function mayFollow(before: VoicedNote | undefined, note: VoicedNote): boolean {
  if (before === undefined) return true;

  const move = Math.abs(note.pitch - before.pitch);

  return move > 0 && move <= WIDEST_MOVE;
}

/** What each note of the bar may be: root, scale note, chord note (in bars of four), approach. */
function slotsOf(input: WalkingInput): readonly (readonly VoicedNote[])[] {
  const { key, chord, meter, ofKey } = input;
  const [root] = chord.notes;
  const scale = barScale(key, chord, ofKey);
  const notes = registerNotes(scale);
  const chordNotes = notes.filter((note) => chord.notes.includes(note.name));
  // The first and last notes of the bar have rules of their own.
  const between = [notes, chordNotes].slice(0, WALKING_SPOTS[meter].length - 2);

  const [nextRoot] = input.next.notes;
  const last = approaches({ scale, keyScale: ofKey, next: nextRoot }, input.outsideNotes);

  return [[{ name: root, pitch: rootPitch(root) }], ...between, last];
}

/** Every line that keeps the rules of 4.2, before it moves into the sound's range. */
export function walkingLines(input: WalkingInput): readonly (readonly VoicedNote[])[] {
  let lines: readonly (readonly VoicedNote[])[] = [[]];

  for (const slot of slotsOf(input)) {
    lines = lines.flatMap((line) =>
      slot.filter((note) => mayFollow(line.at(-1), note)).map((note) => [...line, note]),
    );
  }

  return lines;
}

/** Each move counts 1 / its semitones, so small moves are likelier. */
function weightOf(line: readonly VoicedNote[]): number {
  return line.slice(1).reduce((weight, note, i) => {
    const before = line[i] as VoicedNote;

    return weight / Math.abs(note.pitch - before.pitch);
  }, 1);
}

export function drawLine(
  lines: readonly (readonly VoicedNote[])[],
  random: Random,
): readonly VoicedNote[] {
  return weightedPick(random, lines, weightOf);
}
