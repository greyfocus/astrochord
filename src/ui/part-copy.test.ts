import { expect, test } from 'vitest';
import { arpSteps, fittedHits } from '$core/arpeggio';
import { DEFAULT_PARTS } from '$state/parts';
import type { ArpPartSettings } from '$state/parts';
import { moreSummary, partRowLabel, soundNotice } from './part-copy.js';

function summary(change: Partial<ArpPartSettings>): string {
  const settings = { ...DEFAULT_PARTS.arp, ...change };
  const steps = arpSteps('4/4', settings.rate);

  return moreSummary(settings, steps, fittedHits(settings.hits, steps));
}

test.each([
  ['at the defaults', {}, ''],
  ['with 5 hits of 16', { rate: '1/16', hits: 5 }, ' · 5 of 16 rhythm'],
  ['rotated', { rate: '1/8', hits: 3, rotate: 1 }, ' · 3 of 8 rhythm · rotated 1'],
  ['rotated but playing every step', { rotate: 1 }, ''],
  ['with a seed in Random', { mode: 'random', seed: 42 }, ' · seed 42'],
  ['with a seed that nothing uses', { mode: 'up', seed: 42 }, ''],
  [
    'with everything changed',
    { mode: 'invent', seed: 42, hits: 3, rotate: 2 },
    ' · 3 of 8 rhythm · rotated 2 · seed 42',
  ],
] as const)('More %s reads %s', (_case, change, text) => {
  expect(summary(change)).toBe(text);
});

test('the part row says whether each part plays', () => {
  expect(partRowLabel('chords', true)).toBe('Chords · on');
  expect(partRowLabel('chords', false)).toBe('Chords · off');
  expect(partRowLabel('arp', true)).toBe('Arp · on');
  expect(partRowLabel('arp', false)).toBe('Arp · off');
});

test('a replaced sound is named as playing instead', () => {
  expect(soundNotice('Electric piano')).toBe('Electric piano is playing instead.');
});
