import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { soundId } from '$core/sound';
import { TEST_KIT } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { drumsStudio } from './drum-fixtures';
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

test('rolling a beat takes another one and sets the drums back', () => {
  const studio = drumsStudio({ bent: [{ drum: 'kick', hits: 5, rotate: 0 }] });

  expect(studio.rollBeat()).toBe(true);
  expect(studio.parts.drums.beat).not.toBe('rock');
  expect(studio.parts.drums.bent).toEqual([]);
});

test('inventing another beat draws a seed whose bar differs, and sets the drums back', () => {
  const studio = drumsStudio({ beat: 'invent', bent: [{ drum: 'kick', hits: 5, rotate: 0 }] });
  const before = studio.sequence.events;

  expect(studio.inventBeat()).toBe(true);
  expect(studio.parts.drums.seed).not.toBe(DEFAULT_PARTS.drums.seed);
  expect(studio.parts.drums.bent).toEqual([]);
  expect(studio.sequence.events).not.toEqual(before);
});

test('a part sounds when it is on and has notes, so drums with none left do not', () => {
  const none = (['kick', 'snare', 'closed'] as const).map((drum) => ({ drum, hits: 0, rotate: 0 }));
  const studio = drumsStudio();

  expect(studio.sounding).toEqual({ chords: true, arp: false, bass: false, drums: true });
  studio.setDrums({ bent: none });
  expect(studio.partsOn.drums).toBe(true);
  expect(studio.sounding.drums).toBe(false);
});
