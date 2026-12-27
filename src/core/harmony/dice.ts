import { pick, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import type { ChordKind, PitchClass } from '$core/theory';

import { FOUR_CHORDS } from './loops';
import { GROUP_WEIGHTS, MOVE_GROUPS, classify, scaleNotesOf } from './moves';
import type { Move } from './moves';
import { sameChord, suggestionsFrom } from './next';
import { palette, resolveChord } from './palette';
import type { Chord, ChordRef, Key } from './types';

/** What every draw of one roll shares: worked out once, since the palette is slow to build. */
interface Roll {
  readonly scaleNotes: readonly PitchClass[];
  readonly chords: readonly Chord[];
  readonly tonic: Chord;
  readonly random: Random;
}

/** The suggestions after a chord, never the tonic chord, that pass the test. */
function choices(roll: Roll, from: Chord, accept: (move: Move) => boolean): readonly Move[] {
  return suggestionsFrom(roll.scaleNotes, roll.chords, from).filter(
    (move) => !sameChord(move.to, roll.tonic) && accept(move),
  );
}

/** A group first, weighted, among those with a chord; then a chord of it, each equally likely. */
function draw(roll: Roll, from: Chord, accept: (move: Move) => boolean): Chord {
  const moves = choices(roll, from, accept);
  const groups = MOVE_GROUPS.filter((group) => moves.some((move) => move.group === group));
  const group = weightedPick(roll.random, groups, (g) => GROUP_WEIGHTS[g]);

  return pick(
    roll.random,
    moves.filter((move) => move.group === group),
  ).to;
}

/** Four chords from the tonic chord, following the suggestions, ending where the loop closes home. */
export function randomProgression(key: Key, kind: ChordKind, random: Random): readonly ChordRef[] {
  const { diatonic, borrowed } = palette(key, kind);
  const tonic = resolveChord(key, { degree: 1, borrowed: false, seventh: kind === 'seventh' });
  const roll: Roll = {
    scaleNotes: scaleNotesOf(key),
    chords: [...diatonic, ...borrowed],
    tonic,
    random,
  };
  const homeward = (move: Move): boolean =>
    classify(roll.scaleNotes, move.to, tonic).group === 'strong';
  const progression = [tonic];
  let from = tonic;

  for (let i = 1; i < FOUR_CHORDS; i += 1) {
    from = draw(roll, from, i === FOUR_CHORDS - 1 ? homeward : () => true);
    progression.push(from);
  }

  return progression.map((chord) => chord.ref);
}
