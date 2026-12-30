import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { soundId } from '$core/sound';
import { TEST_KIT } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

test.each([
  ['melodic', 'test'],
  ['unknown', 'tabla'],
])('a %s sound saved for the drums is replaced for good by a change of beat', (_kind, sound) => {
  const drums = { ...DEFAULT_PARTS.drums, on: true, sound: soundId(sound) };
  const studio = new Studio(
    { ...DEFAULT_STATE, parts: { ...DEFAULT_PARTS, drums } },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );

  expect(studio.soundNoticeOf.drums).toBe(`${TEST_KIT.name} is playing instead.`);

  studio.setDrums({ beat: 'funk' });

  expect(studio.parts.drums.sound).toBe(TEST_KIT.id);
  expect(studio.soundNoticeOf.drums).toBeNull();
});
