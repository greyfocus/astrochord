import { expect, test } from 'vitest';

import { PARTS } from '$core/arrangement';
import { DEFAULT_PARTS } from '$state/parts';

import { cellsOfParts, partCells } from './part-cells';

const rates = (rate: '1/8T' | '1/16T') => ({
  arp: { ...DEFAULT_PARTS.arp, rate },
  drums: DEFAULT_PARTS.drums,
});

test('shows the arpeggio by its rate, and the chords and bass in sixteenths', () => {
  const triplets = rates('1/8T');

  expect(PARTS.map((part) => partCells(part, triplets, '4/4'))).toEqual([16, 12, 16, 16]);
  expect(PARTS.map((part) => partCells(part, triplets, '6/8'))).toEqual([12, 12, 12, 12]);
});

test('shows the drums on their beat’s own cells', () => {
  const shuffle = { ...rates('1/8T'), drums: { ...DEFAULT_PARTS.drums, beat: 'shuffle' as const } };

  expect(partCells('drums', shuffle, '4/4')).toBe(12);
  expect(partCells('drums', shuffle, '3/4')).toBe(9);
});

test('gives every part its cells at once', () => {
  const cells = { chords: 16, arp: 24, bass: 16, drums: 16 };

  expect(cellsOfParts(rates('1/16T'), '4/4')).toEqual(cells);
});
