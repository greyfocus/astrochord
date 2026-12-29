import { expect, test } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';

import { partDetail } from './print-copy.js';

const on = { arp: { ...DEFAULT_ARP, rate: '1/32' as const }, meter: '6/8' as const };

test('a strummed part names the gaps that occur, as the step grid does', () => {
  expect(partDetail('chords', { ...on, paces: ['slow', 'fast'] })).toBe(
    'strummed, a 1/32 note apart, or a 1/128 note on short chords',
  );
  expect(partDetail('chords', { ...on, paces: ['fast'] })).toBe('strummed, a 1/128 note apart');
  expect(partDetail('bass', { ...on, paces: [] })).toBe('');
});

test('the arpeggio names the rate in effect and its gate', () => {
  expect(partDetail('arp', { ...on, paces: [] })).toBe('1/32, Normal');
});
