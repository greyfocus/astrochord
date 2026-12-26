import { expect, test } from 'vitest';

import { PARTS } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';

import { partCells } from './part-cells';

test('shows the arpeggio by its rate, and the chords and bass in sixteenths', () => {
  const triplets = { ...DEFAULT_ARP, rate: '1/8T' as const };

  expect(PARTS.map((part) => partCells(part, triplets, '4/4'))).toEqual([16, 12, 16]);
  expect(PARTS.map((part) => partCells(part, triplets, '6/8'))).toEqual([12, 12, 12]);
});
