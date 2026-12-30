import { expect, test } from 'vitest';
import { midi } from '$core/theory';
import { drumRowNames } from './drum-copy.js';

test('names each row’s drum and key in the rows’ order, and leaves out a key that is no drum', () => {
  expect(drumRowNames([midi(42), midi(60), midi(36)])).toEqual([
    { pitch: 42, drum: 'closed', name: 'Closed hat', key: 'F♯1' },
    { pitch: 36, drum: 'kick', name: 'Kick', key: 'C1' },
  ]);
});
