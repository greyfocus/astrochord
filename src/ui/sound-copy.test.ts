import { expect, test } from 'vitest';
import { loadingLabel, soundSize } from './sound-copy.js';

test('a size is in decimal megabytes with one decimal place', () => {
  expect(soundSize(4_200_000)).toBe('4.2 MB');
  expect(soundSize(400_000)).toBe('0.4 MB');
  expect(soundSize(12_000_000)).toBe('12.0 MB');
});

test('loading says how far it is', () => {
  expect(loadingLabel(0)).toBe('Loading · 0%');
  expect(loadingLabel(0.4)).toBe('Loading · 40%');
  expect(loadingLabel(0.999)).toBe('Loading · 99%');
});
