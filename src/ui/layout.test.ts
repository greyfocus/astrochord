import { afterAll, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { Layout, WIDE_QUERY } from './layout.svelte.js';

afterAll(async () => {
  await page.viewport(414, 896);
});

test('wide means at least 1024 pixels and wider than tall', () => {
  expect(WIDE_QUERY).toBe('(min-width: 1024px) and (orientation: landscape)');
});

test.each([
  [1280, 800, true],
  [1024, 768, true],
  [1023, 800, false],
  [834, 1194, false],
  [1100, 1100, false],
])('a %i by %i viewport is wide: %s', async (width, height, wide) => {
  await page.viewport(width, height);
  expect(new Layout().wide).toBe(wide);
});

test.each([
  [852, 393, true],
  [568, 600, true],
  [393, 852, false],
])('a %i by %i viewport is short: %s', async (width, height, short) => {
  await page.viewport(width, height);
  expect(new Layout().short).toBe(short);
});
