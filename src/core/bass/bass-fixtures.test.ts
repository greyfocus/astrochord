import { expect, it } from 'vitest';

import { noteName } from '$core/theory';

import { chordNamed } from './bass-fixtures';

it('finds a chord by its symbol, and throws for one the key lacks', () => {
  const key = { tonic: noteName('C'), scale: 'major' } as const;

  expect(chordNamed(key, 'G').notes[0]).toBe('G');
  expect(() => chordNamed(key, 'F#')).toThrow('No F# in this key');
});
