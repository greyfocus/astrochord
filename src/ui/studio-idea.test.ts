import { expect, test, vi } from 'vitest';
import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import { seededRandom } from '$core/random';
import { soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { TEST_SOUND } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: TEST_SOUND.id },
  arp: null,
  bass: null,
  drums: { beat: 'rock', seed: 1, bent: [], sound: null },
  swing: 50,
};

const LOST = {
  ...DEFAULT_STATE,
  parts: {
    ...DEFAULT_PARTS,
    chords: { ...DEFAULT_PARTS.chords, sound: soundId('gone') },
    bass: { ...DEFAULT_PARTS.bass, sound: soundId('gone') },
  },
};

test('applies an idea, saving it once, and undoes it', () => {
  const save = vi.fn();
  const studio = new Studio(LOST, save, TEST_CATALOGUE, seededRandom(1));

  expect(studio.applyIdea(IDEA)).toBe(true);
  expect(save).toHaveBeenCalledOnce();
  expect(studio.settings.tempo).toBe(IDEA.tempo);
  expect(studio.chords).toHaveLength(IDEA.progression.length);
  expect(studio.applyIdea(IDEA)).toBe(false);
  expect(studio.undo()).toBe(true);
  expect(studio.session.saved).toEqual(LOST);
});

test('gives a part the idea uses a sound that exists, and leaves the others theirs', () => {
  const studio = new Studio(LOST, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  studio.applyIdea(IDEA);

  expect(studio.parts.chords.sound).toBe(TEST_SOUND.id);
  expect(studio.soundNoticeOf.chords).toBeNull();
  expect(studio.parts.bass.sound).toBe(soundId('gone'));
});

test('opens a loop, saving it once, and names what it started from', () => {
  const save = vi.fn();
  const studio = new Studio(LOST, save, TEST_CATALOGUE, seededRandom(1));
  const content = { ...DEFAULT_STATE, progression: IDEA.progression };

  expect(studio.origin).toBeNull();
  expect(studio.openLoop('Mine', content)).toBe(true);
  expect(save).toHaveBeenCalledOnce();
  expect(studio.parts).toEqual(content.parts);
  expect(studio.origin).toBe('Mine');
  expect(studio.openLoop('Twin', content)).toBe(false);
  expect(studio.origin).toBe('Twin');
  expect(studio.undo()).toBe(true);
  expect(studio.session.saved).toEqual(LOST);
  expect(studio.origin).toBeNull();
});

test('names an idea by its recipe, or as told', () => {
  const studio = new Studio(LOST, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  studio.applyIdea(IDEA);
  expect(studio.origin).toBe(IDEA.recipe.name);

  studio.applyIdea(IDEA, 'Axis');
  expect(studio.origin).toBe('Axis');
});
