import { expect, test } from 'vitest';

import { PARTS } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';

import { cellsOfParts, partCells } from './part-cells';

test('shows the arpeggio by its rate, and the chords and bass in sixteenths', () => {
  const triplets = { ...DEFAULT_ARP, rate: '1/8T' as const };

  expect(PARTS.map((part) => partCells(part, triplets, '4/4'))).toEqual([16, 12, 16, 16]);
  expect(PARTS.map((part) => partCells(part, triplets, '6/8'))).toEqual([12, 12, 12, 12]);
});

test('gives every part its cells at once', () => {
  const triplets = { ...DEFAULT_ARP, rate: '1/16T' as const };

  expect(cellsOfParts(triplets, '4/4')).toEqual({ chords: 16, arp: 24, bass: 16, drums: 16 });
});
