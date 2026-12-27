import { describe, expect, test } from 'vitest';

import type { Key } from '$core/harmony';
import { seededRandom } from '$core/random';
import { noteName } from '$core/theory';
import type { VoicedNote } from '$core/voicing';

import { chordNamed } from './bass-fixtures';
import { keyScale } from './scale';
import { drawLine, walkingLines } from './walking';

const C_MAJOR: Key = { tonic: noteName('C'), scale: 'major' };
const AB_MAJOR: Key = { tonic: noteName('Ab'), scale: 'major' };
const DRAWS = 500;
const SMALL_MOVE = 2;
const LARGE_MOVE = 5;

function movesOf(line: readonly VoicedNote[]): number[] {
  return line.slice(1).map((note, i) => Math.abs(note.pitch - (line[i] as VoicedNote).pitch));
}

describe('walkingLines', () => {
  test('off, with nothing within a step, the last note is the next scale note above', () => {
    const lines = walkingLines({
      key: AB_MAJOR,
      ofKey: keyScale(AB_MAJOR),
      chord: chordNamed(AB_MAJOR, 'Dbm'),
      next: chordNamed(AB_MAJOR, 'Fb'),
      meter: '4/4',
      outsideNotes: false,
    });

    expect(lines.length).toBeGreaterThan(0);

    for (const line of lines) expect(line.at(-1)).toEqual({ name: 'G', pitch: 31 });
  });
});

describe('drawLine', () => {
  test('small moves are likelier', () => {
    const lines = walkingLines({
      key: C_MAJOR,
      ofKey: keyScale(C_MAJOR),
      chord: chordNamed(C_MAJOR, 'Dm'),
      next: chordNamed(C_MAJOR, 'G'),
      meter: '4/4',
      outsideNotes: true,
    });
    const moves = Array.from({ length: DRAWS }, (_, seed) =>
      movesOf(drawLine(lines, seededRandom(seed))),
    ).flat();
    const small = moves.filter((move) => move <= SMALL_MOVE);
    const large = moves.filter((move) => move >= LARGE_MOVE);

    expect(small.length).toBeGreaterThan(large.length);
  });
});
