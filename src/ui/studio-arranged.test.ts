import { expect, test, vi } from 'vitest';

import { level, soundId } from '$core/sound';
import { seededRandom } from '$core/random';
import { NO_SWING } from '$core/swing';
import { bpm } from '$core/time';
import { arrangeLoop } from '$state/arranged';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';

import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

const LOOP: SavedState = {
  ...DEFAULT_STATE,
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 5, borrowed: false, seventh: true },
  ],
  parts: {
    ...DEFAULT_PARTS,
    arp: { ...DEFAULT_PARTS.arp, on: true },
    bass: { ...DEFAULT_PARTS.bass, on: true },
  },
};

const SWUNG: SavedState = {
  ...LOOP,
  settings: { ...LOOP.settings, swing: 62 },
  parts: { ...LOOP.parts, arp: { ...LOOP.parts.arp, rate: '1/16' } },
};

const PARTS_OFF: SavedState = {
  ...LOOP,
  parts: { ...LOOP.parts, arp: { ...LOOP.parts.arp, on: false } },
};

const UNKNOWN_SOUND: SavedState = {
  ...LOOP,
  parts: { ...LOOP.parts, chords: { ...LOOP.parts.chords, sound: soundId('gone') } },
};

function studioOf(state: SavedState): Studio {
  return new Studio(state, vi.fn(), TEST_CATALOGUE, seededRandom(1));
}

test.each([
  ['every part on', LOOP],
  ['a part off', PARTS_OFF],
  ['an unknown sound', UNKNOWN_SOUND],
  ['a swing', SWUNG],
])('a loop worked out from its settings plays as the studio does: %s', (_, state) => {
  const studio = studioOf(state);
  const arranged = arrangeLoop(state, TEST_CATALOGUE);

  expect(arranged.key).toEqual(studio.key);
  expect(arranged.chords).toEqual(studio.chords);
  expect(arranged.sequence).toEqual(studio.sequence);

  const moved = studio.sequence.events.some((event) => event.straight !== undefined);

  expect(moved).toBe(state.settings.swing !== NO_SWING);
});

test('a level, a tempo or a shape builds no new sequence', () => {
  const studio = studioOf(LOOP);
  const sequence = studio.sequence;

  expect(studio.setLevel('arp', level(30))).toBe(true);
  expect(studio.setTempo(bpm(120))).toBe(true);
  expect(studio.setShape('bass', 'soft')).toBe(true);
  expect(studio.sequence).toBe(sequence);
});
