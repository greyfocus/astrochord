import { expect, test } from 'vitest';

import { rowChange } from './row-change.js';

/** The chords named in a string, apart by spaces. */
const chords = (row: string) => row.split(' ').filter((chord) => chord !== '');

test.each([
  ['a chord added at the end', 'a b', 'a b c', 'appended'],
  ['the first chord', '', 'a', 'appended'],
  ['a progression one longer', 'a b c d', 'v w x y z', 'replaced'],
  ['a progression as long', 'a b', 'c d', 'replaced'],
  ['a chord inserted inside', 'a b', 'a c b', null],
  ['a move', 'a b c', 'b a c', null],
  ['a removal', 'a b c', 'a c', null],
  ['a clearing', 'a b', '', null],
  ['no change', 'a b', 'a b', null],
])('%s is %s -> %s: %s', (_what, before, now, change) => {
  expect(rowChange(chords(before), chords(now))).toBe(change);
});
