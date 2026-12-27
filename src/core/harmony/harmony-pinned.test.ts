/**
 * Pins every key's chords, and the loops of a new idea with their chances and the ones that seeds
 * draw, so that no faster way to work them out changes one by accident.
 */
import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES, tonicOf } from '$core/theory';
import type { ChordKind, ScaleName } from '$core/theory';

import { listLoops, loopDrawer } from './loops';
import type { LoopLength } from './loops';
import { palette } from './palette';
import { key } from './test-chords';
import type { Chord, ChordRef, Key } from './types';

const LENGTHS: readonly LoopLength[] = [2, 4, 8];
const SEEDS = [1, 2, 3, 4, 5];
const CASES = SCALE_NAMES.flatMap((scale) => CHORD_KINDS.map((kind) => ({ scale, kind })));

/** A few of the draws in full: degree, b for borrowed, 7 for a seventh. */
const DRAWN: readonly (readonly [LoopLength, readonly string[]])[] = [
  [2, ['17 57', '17 57', '17 57', '17 77', '17 57']],
  [4, ['57 77 17 27', '57 27 77 17', '77 5b7 17 37', '1b7 47 57 17', '17 37 67 77']],
  [
    8,
    [
      '17 27 57 27 17 27 57 47',
      '17 37 47 77 17 37 47 2b7',
      '17 37 67 4b7 17 37 67 47',
      '17 77 67 5b7 17 77 67 27',
      '17 37 67 27 17 37 67 47',
    ],
  ],
];

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function hash(text: string): string {
  let sum = FNV_OFFSET;

  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), FNV_PRIME);

  return (sum >>> 0).toString(16).padStart(8, '0');
}

const keysOf = (scale: ScaleName): readonly Key[] =>
  PITCH_CLASSES.map((pc) => ({ tonic: tonicOf(pc, scale), scale }));

const idOf = (ref: ChordRef): string =>
  `${String(ref.degree)}${ref.borrowed ? 'b' : ''}${ref.seventh ? '7' : ''}`;

const chordText = (chord: Chord): string =>
  [
    idOf(chord.ref),
    chord.degree,
    chord.symbol,
    chord.roman,
    chord.quality,
    chord.harmonicFunction,
    ...chord.notes,
  ].join(' ');

function paletteText(k: Key, kind: ChordKind): string {
  const { diatonic, borrowed } = palette(k, kind);

  return [diatonic, borrowed].map((row) => row.map(chordText).join(',')).join('|');
}

/** Every loop in the order listed, its chance to the last bit, then what each seed draws. */
function loopsText(k: Key, kind: ChordKind, length: LoopLength): string {
  const listed = listLoops(k, kind, length).map(({ four, other, chance }) =>
    [...four.map(({ symbol }) => symbol), other?.symbol, chance].join(' '),
  );
  const draw = loopDrawer(k, kind, length);
  const drawn = SEEDS.map((seed) => draw(seededRandom(seed)).map(idOf).join(' '));

  return [...listed, ...drawn].join(',');
}

/** One scale and kind, in all its keys, with a hash of the loops of each length. */
function loopsLine(scale: ScaleName, kind: ChordKind): string {
  const hashes = LENGTHS.map((length) => {
    const texts = keysOf(scale).map((k) => loopsText(k, kind, length));

    return `${String(length)} ${hash(texts.join(';'))}`;
  });

  return [`${scale} ${kind}`, ...hashes].join(' | ');
}

describe('the chords of every key', () => {
  it('are the pinned ones, spelling, function and all', () => {
    const pinned = CASES.map(({ scale, kind }) => {
      const text = keysOf(scale).map((k) => paletteText(k, kind));

      return `${scale} ${kind} ${hash(text.join(';'))}`;
    });

    expect(pinned).toMatchInlineSnapshot(`
      [
        "major triad 80b1d905",
        "major seventh 83161f98",
        "minor triad 7d6433ca",
        "minor seventh 13a973dd",
        "dorian triad b7ac816c",
        "dorian seventh 8f78e4bc",
        "mixolydian triad c0736cb6",
        "mixolydian seventh f4480c79",
        "lydian triad b12d9092",
        "lydian seventh 2f99b89a",
        "phrygian triad 69d8f44b",
        "phrygian seventh 39345209",
      ]
    `);
  });
});

describe('the loops of a new idea', () => {
  it('have the pinned chances and draws in every key', () => {
    const pinned = CASES.map(({ scale, kind }) => loopsLine(scale, kind));

    expect(pinned).toMatchInlineSnapshot(`
      [
        "major triad | 2 8a609f11 | 4 bcb8ca92 | 8 5a16b456",
        "major seventh | 2 04863cea | 4 80325915 | 8 37275176",
        "minor triad | 2 f8e7b908 | 4 da39f6b8 | 8 c63b217a",
        "minor seventh | 2 121c9abc | 4 9e89d523 | 8 cd62b2f8",
        "dorian triad | 2 05ee771b | 4 e441fa98 | 8 fb7b4e10",
        "dorian seventh | 2 dc3f3e69 | 4 294a59fc | 8 254864de",
        "mixolydian triad | 2 76d8cdaf | 4 51bcb1a5 | 8 686999ce",
        "mixolydian seventh | 2 1bb765f9 | 4 84934c15 | 8 0a1ab128",
        "lydian triad | 2 549a87a1 | 4 ef754481 | 8 51f46f76",
        "lydian seventh | 2 33552d10 | 4 9aacdb25 | 8 83f7d64a",
        "phrygian triad | 2 75a97fb5 | 4 fc710e85 | 8 bec3a7ce",
        "phrygian seventh | 2 1033f2a7 | 4 14c95ac2 | 8 570867d2",
      ]
    `);
  });

  it.each(DRAWN)('gives seeds the pinned loops of %i sevenths in A minor', (length, expected) => {
    const draw = loopDrawer(key('A', 'minor'), 'seventh', length);

    expect(SEEDS.map((seed) => draw(seededRandom(seed)).map(idOf).join(' '))).toEqual(expected);
  });
});
