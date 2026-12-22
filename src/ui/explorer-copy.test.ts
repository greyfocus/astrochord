import { expect, test } from 'vitest';
import { describeMove, explainProgression, palette, resolveChord } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES, noteName, tonicOf } from '$core/theory';
import type { ChordKind, ScaleName } from '$core/theory';
import { addLabel, hearLabel, pairCaption, reasonOf, toneLine, whyHere } from './explorer-copy.js';

function find(key: Key, kind: ChordKind, symbol: string): Chord {
  const { diatonic, borrowed } = palette(key, kind);
  const found = [...diatonic, ...borrowed].find((c) => c.symbol === symbol);

  if (found === undefined) throw new Error(`no ${symbol}`);

  return found;
}

interface Case {
  tonic: string;
  scale: ScaleName;
  from: string;
  to: string;
  fromKind?: ChordKind;
  kind?: ChordKind;
}

function reason({ tonic, scale, from, to, fromKind = 'triad', kind = 'triad' }: Case): string {
  const key: Key = { tonic: noteName(tonic), scale };

  return reasonOf(key, describeMove(key, find(key, fromKind, from), find(key, kind, to)));
}

const C = { tonic: 'C', scale: 'major' } as const;
const A = { tonic: 'A', scale: 'minor' } as const;

test('a falling fifth', () => {
  expect(reason({ ...C, from: 'C', to: 'F' })).toBe(
    'The root falls a fifth, from C to F: the strongest pull between chords. C stays; E and G move to F and A.',
  );
});

test('coming home by a perfect cadence, a plagal cadence, or neither', () => {
  expect(reason({ ...C, from: 'G', to: 'C' })).toBe(
    'Perfect cadence: the strongest way home. G stays; B and D move to C and E.',
  );
  expect(reason({ ...C, from: 'F', to: 'C' })).toBe(
    'Plagal cadence: the soft “amen” way home. C stays; F and A move to E and G.',
  );
  expect(reason({ ...C, from: 'Bb', to: 'C' })).toBe(
    'Comes home to C. Every note moves: B♭, D and F to C, E and G.',
  );
});

test('shared notes are little movement', () => {
  expect(reason({ ...C, from: 'C', to: 'Am' })).toBe(
    'Little movement: C and E stay; G moves to A.',
  );
});

test('the deceptive cadence names the expected tonic chord', () => {
  expect(reason({ ...C, from: 'G', to: 'Am' })).toBe(
    'Deceptive cadence: the ear expects C, and Am arrives instead. Every note moves: G, B and D to A, C and E.',
  );
  expect(reason({ ...A, from: 'E', to: 'F' })).toBe(
    'Deceptive cadence: the ear expects Am, and F arrives instead. Every note moves: E, G♯ and B to F, A and C.',
  );
});

test('a borrowed chord names the notes outside the key and the colour', () => {
  expect(reason({ ...C, from: 'C', to: 'Fm' })).toBe(
    'Borrowed from C minor: A♭ is not in C major, for a darker colour. C stays; E and G move to F and A♭.',
  );
  expect(reason({ ...C, from: 'C', to: 'Eb' })).toContain('E♭ and B♭ are not in C major');
  expect(reason({ ...A, from: 'Am', to: 'E' })).toBe(
    'Borrowed from A major: G♯ is not in A natural minor, for a brighter colour. E stays; A and C move to G♯ and B.',
  );
});

test('a step, a leap and the same chord', () => {
  expect(reason({ ...C, from: 'C', to: 'Dm' })).toBe(
    'The root moves a step, from C to D. Every note moves: C, E and G to D, F and A.',
  );
  expect(reason({ ...C, from: 'Bb', to: 'Em' })).toBe(
    'The root leaps from B♭ to E. Every note moves: B♭, D and F to E, G and B.',
  );
  expect(reason({ ...C, from: 'C', to: 'C' })).toBe('The same chord again.');
});

test('the deceptive cadence names the tonic chord in the kind of the move', () => {
  expect(reason({ ...C, from: 'G7', to: 'Am7', fromKind: 'seventh', kind: 'seventh' })).toContain(
    'the ear expects Cmaj7, and Am7 arrives',
  );
  expect(reason({ ...C, from: 'G', to: 'Am' })).toContain('the ear expects C, and');
});

test('a seventh added or dropped', () => {
  expect(reason({ ...C, from: 'C', to: 'Am7', kind: 'seventh' })).toBe(
    'Little movement: C, E and G stay; A is added.',
  );
  expect(reason({ ...C, from: 'Cmaj7', to: 'C', fromKind: 'seventh' })).toBe(
    'Little movement: C, E and G stay; B drops out.',
  );
});

/** Every reason from each chord of the palette to each other chord, in one key. */
function reasonsIn(key: Key, kind: ChordKind): string[] {
  const { diatonic, borrowed } = palette(key, kind);
  const all = [...diatonic, ...borrowed];

  return all.flatMap((from) => all.map((to) => reasonOf(key, describeMove(key, from, to))));
}

test('no sentence spells an accidental in plain text, in any key, scale and kind', () => {
  const keys = PITCH_CLASSES.flatMap((pc) =>
    SCALE_NAMES.map((scale): Key => ({ tonic: tonicOf(pc, scale), scale })),
  );

  for (const key of keys) {
    for (const kind of CHORD_KINDS) {
      expect(reasonsIn(key, kind).filter((line) => /[A-G](?:b|#)/.test(line))).toEqual([]);
    }
  }
});

test('a move without notes to name still reads without a stray "and"', () => {
  const key: Key = { tonic: noteName('C'), scale: 'major' };
  const move = describeMove(key, find(key, 'triad', 'C'), find(key, 'triad', 'Fm'));

  expect(reasonOf(key, { ...move, outside: [], kept: [], left: [], arrived: [] })).not.toContain(
    ' and ',
  );
});

test('the sentences built around a chord read as the page shows them', () => {
  const key: Key = { tonic: noteName('C'), scale: 'major' };
  const c = find(key, 'triad', 'C');
  const g = find(key, 'triad', 'G');

  expect(pairCaption(g, c)).toBe('G · V to C · I');
  expect(addLabel(g, c)).toBe('Add C · I after G · V');
  expect(hearLabel(g, c)).toBe('Hear the pair: G · V then C · I');
  expect(toneLine({ note: noteName('E'), interval: 'major-third', semitones: 4 })).toBe(
    'E: major third, 4 half steps. Gives a major chord its bright sound.',
  );
  expect(toneLine({ note: noteName('C'), interval: 'root', semitones: 0 })).toBe(
    'C: the root, the note the chord is named after.',
  );
});

/** Why each chord of C–Am–F–G is where it is. */
function whyOf(index: number, degrees: readonly (1 | 4 | 5 | 6)[] = [1, 6, 4, 5]) {
  const key: Key = { tonic: noteName('C'), scale: 'major' };
  const chords = degrees.map((degree) =>
    resolveChord(key, { degree, borrowed: false, seventh: false }),
  );

  return whyHere(key, explainProgression(key, chords), index);
}

test('a chord in the middle is explained by the move in and the move out', () => {
  const [into, out, ...rest] = whyOf(2);

  expect(rest).toEqual([]);
  expect(into).toMatch(/^From Am · vi: .*A and C stay/);
  expect(out).toMatch(/^To G · V: /);
});

test('the first chord has only the move out of it', () => {
  expect(whyOf(0)).toHaveLength(1);
  expect(whyOf(0)[0]).toMatch(/^To Am · vi: /);
});

test('the last chord leads back to the first, with the cadence named', () => {
  const lines = whyOf(3);

  expect(lines).toHaveLength(2);
  expect(lines[1]).toMatch(/^Back to C · I: Perfect cadence: the strongest way home\./);
});

test('a chord alone has no move to explain', () => {
  expect(whyOf(0, [1])).toEqual([]);
});
