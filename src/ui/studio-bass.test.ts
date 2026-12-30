import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { TEST_BASS, TEST_KIT } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import type { BassPartSettings } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';
import { studioOf } from './views-fixtures';

const bass = (change: Partial<BassPartSettings> = {}) => ({
  bass: { ...DEFAULT_PARTS.bass, on: true, ...change },
});

const lineOf = (studio: Studio) =>
  studio.sequence.events.filter((e) => e.part === 'bass').map((e) => e.pitch);

const rhythmOf = (studio: Studio) =>
  studio.sequence.events.filter((e) => e.part === 'bass').map((e) => e.start);

test('plays the bass in its default sound, and nothing while it is off', () => {
  const studio = studioOf([1, 5]);

  expect(studio.bassSound).toBe(TEST_BASS);
  expect(studio.partsOn.bass).toBe(false);
  expect(lineOf(studio)).toEqual([]);
  expect(studio.setBass({ on: true })).toBe(true);
  expect(lineOf(studio)).toHaveLength(8);
});

test('a roll of the Root pattern changes the rhythm and leaves the seed', () => {
  const studio = studioOf([1, 5], bass());
  const before = rhythmOf(studio);

  expect(studio.rollBass()).toBe(true);
  expect(studio.parts.bass.rhythm).not.toBe('beat');
  expect(studio.parts.bass.seed).toBe(DEFAULT_PARTS.bass.seed);
  expect(rhythmOf(studio)).not.toEqual(before);
});

test('a roll of Walking changes the notes and leaves the rhythm', () => {
  const studio = studioOf([1, 5], bass({ pattern: 'walking' }));

  for (let roll = 0; roll < 10; roll += 1) {
    const before = lineOf(studio);

    expect(studio.rollBass()).toBe(true);
    expect(lineOf(studio)).not.toEqual(before);
  }

  expect(studio.parts.bass.rhythm).toBe('beat');
});

test('a roll of Walking with no chords changes the seed', () => {
  const studio = studioOf([], bass({ pattern: 'walking' }));

  expect(studio.rollBass()).toBe(true);
  expect(studio.parts.bass.seed).not.toBe(DEFAULT_PARTS.bass.seed);
});

test.each([
  ['meter', (studio: Studio) => studio.setMeter('3/4')],
  ['key', (studio: Studio) => studio.setTonic(pitchClass(noteName('D')))],
])('a new %s changes the walking line and not its seed', (_case, change) => {
  const studio = studioOf([1, 5], bass({ pattern: 'walking' }));
  const before = lineOf(studio);

  change(studio);

  expect(lineOf(studio)).not.toEqual(before);
  expect(studio.parts.bass.seed).toBe(DEFAULT_PARTS.bass.seed);
});

test('a replaced bass sound gives its notice, and is saved with the next change', () => {
  const save = vi.fn();
  const studio = new Studio(
    { ...DEFAULT_STATE, parts: { ...DEFAULT_PARTS, ...bass({ sound: soundId('tuba') }) } },
    save,
    TEST_CATALOGUE,
    seededRandom(1),
  );

  expect(studio.soundNoticeOf.bass).toBe(`${studio.bassSound.name} is playing instead.`);
  studio.setBass({ rhythm: 'held' });
  expect(studio.parts.bass.sound).toBe(studio.bassSound.id);
  expect(studio.soundNoticeOf.bass).toBeNull();
});

test('a new level of the bass leaves the sequence the same object', () => {
  const studio = studioOf([1], bass());
  const sequence = studio.sequence;

  studio.setLevel('bass', level(50));

  expect(studio.sequence).toBe(sequence);
});

test('a new tempo leaves the sequence the same object', () => {
  const studio = studioOf([1], bass({ pattern: 'walking' }));
  const sequence = studio.sequence;

  expect(studio.setTempo(bpm(90))).toBe(true);
  expect(studio.sequence).toBe(sequence);
});

test('the listed part is the bass when it alone is on', () => {
  const studio = studioOf([1], {
    ...bass(),
    chords: { ...DEFAULT_PARTS.chords, on: false },
  });

  expect(studio.listedPart).toBe('bass');
});

test('gives each part’s sound by part', () => {
  const studio = studioOf([1], bass());

  expect(studio.soundOf).toEqual({
    chords: studio.chordSound,
    arp: studio.arpSound,
    bass: TEST_BASS,
    drums: TEST_KIT,
  });
});
