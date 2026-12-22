import { expect, test } from 'vitest';
import { resolveChord } from '$core/harmony';
import { bpm } from '$core/time';
import { DEFAULT_STATE } from '$state/saved';
import { keyOf } from '$state/settings';
import { keyButtonLabel, positionLabel } from './stage-copy.js';

const { settings } = DEFAULT_STATE;
const key = keyOf(settings);
const degrees = [1, 6, 4, 5] as const;
const chords = degrees.map((degree) =>
  resolveChord(key, { degree, borrowed: false, seventh: false }),
);

test('the key button names the key, scale, tempo and meter', () => {
  expect(keyButtonLabel(settings, key)).toBe('C major · 96 · 4/4 ▾');

  const minor = { ...settings, scale: 'minor' as const, tempo: bpm(120) };

  expect(keyButtonLabel(minor, keyOf(minor))).toBe('C natural minor · 120 · 4/4 ▾');
});

test('the position counts the bars while stopped', () => {
  expect(positionLabel(null, chords)).toBe('4 bars');
  expect(positionLabel(null, chords.slice(0, 1))).toBe('1 bar');
});

test('the position names the playing bar and its chord', () => {
  expect(positionLabel(1, chords)).toBe('Bar 2 of 4 · Am');
});

test('there is no position without chords', () => {
  expect(positionLabel(null, [])).toBe('');
  expect(positionLabel(0, [])).toBe('');
});
