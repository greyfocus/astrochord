import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

test('arranges the chords with the saved strum', () => {
  const studio = new Studio(
    { ...DEFAULT_STATE, progression: [{ degree: 1, borrowed: false, seventh: false }] },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
  const starts = () => studio.sequence.events.map((e) => e.start);

  expect(starts()).toEqual([0, 0, 0]);
  expect(studio.setChordPart({ strum: 'slow' })).toBe(true);
  expect(starts()).toEqual([0, 0.5, 1]);
});
