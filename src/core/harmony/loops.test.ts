import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { PITCH_CLASSES, SEMITONES_PER_OCTAVE, pitchClass, tonicOf } from '$core/theory';
import type { ChordKind, ScaleName } from '$core/theory';

import { EIGHT_CHORDS, FOUR_CHORDS, ideaLoop, listLoops, loopDrawer } from './loops';
import type { LoopLength } from './loops';
import { classify, scaleNotesOf } from './moves';
import type { Move } from './moves';
import { palette, resolveChord } from './palette';
import { sameRef } from './refs';
import { key } from './test-chords';
import type { Chord, ChordRef, Key } from './types';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);
const SHARE_SEEDS = 3000;

type Row = readonly [ScaleName, ChordKind, LoopLength];

/** Every scale, kind and length that a recipe allows (spec section 3). */
const ROWS: readonly Row[] = [
  ['major', 'triad', 4],
  ['major', 'triad', 8],
  ['mixolydian', 'triad', 4],
  ['mixolydian', 'triad', 8],
  ['minor', 'triad', 2],
  ['minor', 'triad', 4],
  ['minor', 'triad', 8],
  ['dorian', 'triad', 4],
  ['phrygian', 'triad', 2],
  ['phrygian', 'triad', 4],
  ['major', 'seventh', 2],
  ['major', 'seventh', 4],
  ['major', 'seventh', 8],
  ['minor', 'seventh', 2],
  ['minor', 'seventh', 4],
  ['minor', 'seventh', 8],
  ['dorian', 'seventh', 2],
  ['dorian', 'seventh', 4],
  ['dorian', 'seventh', 8],
  ['lydian', 'seventh', 4],
  ['lydian', 'seventh', 8],
  ['mixolydian', 'seventh', 4],
];

/** The note that sets a mode apart, in semitones above the home note. */
const SCALE_NOTES: Partial<Record<ScaleName, number>> = {
  dorian: 9,
  mixolydian: 10,
  lydian: 6,
  phrygian: 1,
};

const isHome = (ref: ChordRef): boolean => ref.degree === 1 && !ref.borrowed;

/** A key and kind with its chords and moves worked out once, since the palette is slow to build. */
function setting(k: Key, kind: ChordKind) {
  const scaleNotes = scaleNotesOf(k);
  const { diatonic, borrowed } = palette(k, kind);
  const all = [...diatonic, ...borrowed];
  const home = resolveChord(k, { degree: 1, borrowed: false, seventh: kind === 'seventh' });
  const moves = new Map<string, Move>();

  const chord = (ref: ChordRef): Chord => {
    const found = all.find((each) => sameRef(each.ref, ref));

    if (found === undefined) throw new Error('A chord outside the palette');

    return found;
  };

  const move = (from: ChordRef, to: ChordRef): Move => {
    const id = JSON.stringify([from, to]);
    const known = moves.get(id) ?? classify(scaleNotes, chord(from), chord(to));

    moves.set(id, known);

    return known;
  };

  return { k, home: home.ref, chord, move };
}

type Setting = ReturnType<typeof setting>;

const leadsHome = (s: Setting, from: ChordRef): boolean => s.move(from, s.home).group === 'strong';

/** Every move along the list is one Where next suggests. */
function expectFollows(s: Setting, refs: readonly ChordRef[]): void {
  refs.slice(1).forEach((ref, i) => {
    expect(s.move(refs[i] as ChordRef, ref).group).not.toBeNull();
  });
}

/** Turned back to begin at the home chord, which it holds once. */
function expectFour(s: Setting, refs: readonly ChordRef[]): void {
  const at = refs.findIndex(isHome);
  const turned = [...refs.slice(at), ...refs.slice(0, at)];

  expect(refs.filter(isHome)).toHaveLength(1);
  expect(turned[0]).toEqual(s.home);
  expectFollows(s, turned);
  expect(leadsHome(s, turned[3] as ChordRef)).toBe(true);
}

function expectEight(s: Setting, refs: readonly ChordRef[]): void {
  const [first, second] = [refs.slice(0, FOUR_CHORDS), refs.slice(FOUR_CHORDS)];

  expect(refs[0]).toEqual(s.home);
  expect(second.slice(0, 3)).toEqual(first.slice(0, 3));
  expect(second[3]).not.toEqual(first[3]);

  for (const four of [first, second]) {
    expect(four.filter(isHome)).toHaveLength(1);
    expectFollows(s, four);
    expect(leadsHome(s, four[3] as ChordRef)).toBe(true);
  }
}

function expectTwo(s: Setting, refs: readonly ChordRef[]): void {
  const [first, other] = refs as [ChordRef, ChordRef];

  expect(first).toEqual(s.home);
  expect(other.borrowed).toBe(false);
  expect(isHome(other)).toBe(false);
  expect(leadsHome(s, other)).toBe(true);
}

const SHAPES: Readonly<Record<LoopLength, (s: Setting, refs: readonly ChordRef[]) => void>> = {
  2: expectTwo,
  4: expectFour,
  8: expectEight,
};

/** A mode's loop has a chord of its own, besides the home chord, with the mode's note. */
function expectColour(s: Setting, refs: readonly ChordRef[]): void {
  const above = SCALE_NOTES[s.k.scale];

  if (above === undefined) return;

  const note = (pitchClass(s.k.tonic) + above) % SEMITONES_PER_OCTAVE;
  const colourful = refs.filter(
    (ref) =>
      !ref.borrowed && !isHome(ref) && s.chord(ref).notes.some((each) => pitchClass(each) === note),
  );

  expect(colourful.length).toBeGreaterThan(0);
}

function expectLoop(s: Setting, length: LoopLength, refs: readonly ChordRef[]): void {
  expect(refs).toHaveLength(length);
  expect(refs.map((ref) => s.chord(ref).quality)).not.toContain('diminished');

  for (let at = 0; at < length; at += FOUR_CHORDS) {
    const group = refs.slice(at, at + FOUR_CHORDS);

    expect(group.filter((ref) => ref.borrowed).length).toBeLessThanOrEqual(1);
  }

  SHAPES[length](s, refs);
  expectColour(s, refs);
}

describe('the loops of a new idea', () => {
  it.each(ROWS)('keep the rules in every key: %s %s, %i chords', (scale, kind, length) => {
    for (const pc of PITCH_CLASSES) {
      const k = { tonic: tonicOf(pc, scale), scale };
      const s = setting(k, kind);
      const draw = loopDrawer(k, kind, length);

      for (const seed of SEEDS) expectLoop(s, length, draw(seededRandom(seed)));
    }
  });
});

/** The chance of the listed loop with these chords; an eight-chord one is named by its four, then its last. */
function chanceOf(length: LoopLength, symbols: string): number | undefined {
  return listLoops(key('C'), 'triad', length).find(
    ({ four, other }) =>
      [...four, ...(other === undefined ? [] : [other])].map((chord) => chord.symbol).join(' ') ===
      symbols,
  )?.chance;
}

/*
 * Worked out by hand in C major triads, with the group weights strong 4, smooth 2, twist 1:
 * after C, F is strong, Em G Am smooth, four borrowed: F is 4/7.
 * after F, none is strong, Dm Am smooth, four borrowed: Dm is 2/3 of a half, 1/3.
 * after Dm, those that lead home are G (strong), F (smooth), Fm Ab Bb (twist): G is 4/7.
 * in place of that G, F is smooth and Fm Ab Bb twist: F is 2/3, Fm a third of 1/3.
 */
describe('the chance of a loop', () => {
  const C_F_DM_G = (4 / 7) * (1 / 3) * (4 / 7);

  it('is the product of the chances of its moves', () => {
    expect(chanceOf(FOUR_CHORDS, 'C F Dm G')).toBeCloseTo(C_F_DM_G, 10);
  });

  it.each([
    ['F', 2 / 3],
    ['Fm', 1 / 9],
  ])('for eight chords, weighs %s among the last chords left', (last, share) => {
    expect(chanceOf(EIGHT_CHORDS, `C F Dm G ${last}`)).toBeCloseTo(C_F_DM_G * share, 10);
  });
});

describe('ideaLoop', () => {
  it.each([2, FOUR_CHORDS, EIGHT_CHORDS] as const)(
    'gives a seed one loop of %i chords',
    (length) => {
      const k = key('D', 'dorian');
      const roll = () => ideaLoop(k, 'seventh', length, seededRandom(7));

      expect(roll()).toHaveLength(length);
      expect(roll()).toEqual(roll());
    },
  );

  it('gives Phrygian triads ♭II and ♭vii beside the home chord, and nothing else', () => {
    const draw = loopDrawer(key('E', 'phrygian'), 'triad', 2);
    const others = SEEDS.map((seed) => draw(seededRandom(seed))[1]?.degree);

    expect(new Set(others)).toEqual(new Set([2, 7]));
  });

  it('gives a move the chance of its group, as Roll chords does', () => {
    const draw = loopDrawer(key('C'), 'triad', FOUR_CHORDS);
    const seconds = Array.from({ length: SHARE_SEEDS }, (_, seed) => {
      const loop = draw(seededRandom(seed));
      const at = loop.findIndex(isHome);

      return loop[(at + 1) % loop.length] as ChordRef;
    });
    const toFour = seconds.filter((ref) => ref.degree === 4 && !ref.borrowed);

    // IV is the one strong move from I, beside three smooth and four borrowed ones, so the weights
    // (4, 2, 1) give it 4 in 7: about 0.60 once loops with two borrowed chords are dropped.
    expect(toFour.length / SHARE_SEEDS).toBeGreaterThan(0.5);
  });

  it('starts about one four-chord loop in three away from home, at any other chord', () => {
    const draw = loopDrawer(key('C'), 'triad', FOUR_CHORDS);
    const places = Array.from({ length: SHARE_SEEDS }, (_, seed) =>
      draw(seededRandom(seed)).findIndex(isHome),
    );
    const away = places.filter((place) => place !== 0).length / SHARE_SEEDS;

    expect(away).toBeGreaterThan(0.3);
    expect(away).toBeLessThan(0.37);
    expect(new Set(places)).toEqual(new Set([0, 1, 2, 3]));
  });
});
