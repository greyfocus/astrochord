import { expect, test, vi } from 'vitest';
import type { SoundCatalogue } from '$core/arrangement';
import { RECIPES } from '$core/ideas';
import type { Idea } from '$core/ideas';
import { PRESETS, PRESET_STYLES } from '$core/presets';
import { seededRandom } from '$core/random';
import type { SoundId, SoundInfo } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { TEST_BASS, TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE, settle } from './app-fixtures';
import { BIG_SOUND, HUGE_SOUND, gatedView } from './conductor-fixtures';
import { Ideas } from './ideas.js';
import type { SoundChooser } from './sound-chooser.svelte.js';
import { Studio } from './studio.svelte.js';

const ROLLS = 60;

type Chooser = Pick<SoundChooser, 'isLoaded'>;

const ALL_LOADED: Chooser = { isLoaded: () => true };

function ideas(catalogue = TEST_CATALOGUE, chooser: Chooser = ALL_LOADED) {
  const studio = new Studio(DEFAULT_STATE, vi.fn(), catalogue, seededRandom(1));

  return { studio, ideas: new Ideas(studio, chooser) };
}

function lastOf(made: Ideas): Idea {
  if (made.last === null) throw new Error('no idea');

  return made.last;
}

/** Ideas rolled one after another, with `between` run after each. */
function rolls(made: Ideas, between: () => void = () => undefined): readonly Idea[] {
  return Array.from({ length: ROLLS }, () => {
    made.roll();
    between();

    return lastOf(made);
  });
}

function expectDifferentNeighbours(rolled: readonly Idea[]): void {
  rolled.slice(1).forEach((idea, index) => {
    expect(idea.recipe.style).not.toBe(rolled[index]?.recipe.style);
    expect(idea.chords.pattern).not.toBe(rolled[index]?.chords.pattern);
  });
}

test('gives the studio an idea and remembers it', () => {
  const { studio, ideas: made } = ideas();

  expect(made.last).toBeNull();
  expect(made.roll()).toBe(true);

  const idea = lastOf(made);

  expect(studio.settings.tempo).toBe(idea.tempo);
  expect(studio.progression).toEqual(idea.progression);
  expect(studio.parts.chords.pattern).toBe(idea.chords.pattern);
});

test('two rolls in a row differ in style and chord rhythm', () => {
  expectDifferentNeighbours(rolls(ideas().ideas));
});

test.each([
  ['an Undo', (studio: Studio) => studio.undo()],
  ['an edit', (studio: Studio) => studio.setChordPart({ pattern: 'ballad' })],
] as const)('%s in between does not change which idea was last', (_, between) => {
  const { studio, ideas: made } = ideas();

  expectDifferentNeighbours(rolls(made, () => between(studio)));
});

test('an idea that changes nothing is the last one too', () => {
  const first = ideas();

  first.ideas.roll();

  const again = new Studio(first.studio.session.saved, vi.fn(), TEST_CATALOGUE, seededRandom(1));
  const made = new Ideas(again, ALL_LOADED);

  expect(made.roll()).toBe(false);
  expect(lastOf(made).recipe.id).toBe(lastOf(first.ideas).recipe.id);
});

const AXIS = PRESETS.find((preset) => preset.id === 'axis') ?? expect.fail('no Axis');

test('a preset in its style is applied, keeps the home note and is the last one', () => {
  const { studio, ideas: made } = ideas();

  studio.setTonic(pitchClass(noteName('D')));

  expect(made.loadPreset(AXIS)).toBe(true);
  expect(lastOf(made).recipe.id).toBe('bright-pop');
  expect(studio.settings).toMatchObject({ tonic: pitchClass(noteName('D')), tempo: 112 });
  expect(made.loadPreset(AXIS)).toBe(false);
  expect(lastOf(made).recipe.id).toBe('bright-pop');
});

test('two ideas in a row differ in style and rhythm also after a preset in its style', () => {
  const { ideas: made } = ideas();
  const pairs = Array.from({ length: ROLLS }, () => {
    made.loadPreset(AXIS);

    const before = lastOf(made);

    expect(before.recipe.id).toBe('bright-pop');

    made.roll();

    return [before, lastOf(made)] as const;
  });

  pairs.forEach(expectDifferentNeighbours);
});

test.each(PRESET_STYLES)('%s rolls its two recipes in turn', (style) => {
  const { studio, ideas: made } = ideas();
  const drawn = Array.from({ length: ROLLS }, () => {
    expect(made.rollStyle(style)).toBe(true);
    expect(studio.progression).toEqual(lastOf(made).progression);

    return lastOf(made).recipe.id;
  });
  const own = RECIPES.filter((recipe) => recipe.style === style).map((recipe) => recipe.id);

  expect(own).toHaveLength(2);
  expect(new Set(drawn)).toEqual(new Set(own));
  drawn.slice(1).forEach((id, index) => {
    expect(id).not.toBe(drawn[index]);
  });
});

const SPARE_KEYS: SoundInfo = { ...TEST_SOUND_2, family: 'keys' };

/** Two sounds for the recipes' keys, one of them the default. */
const TWO_KEYS: SoundCatalogue = {
  sounds: [TEST_SOUND, SPARE_KEYS, TEST_BASS],
  defaults: TEST_CATALOGUE.defaults,
  fallback: TEST_CATALOGUE.fallback,
};

function chordSounds(isLoaded: (sound: SoundInfo) => boolean): Set<SoundId | null> {
  const rolled = rolls(ideas(TWO_KEYS, { isLoaded }).ideas);

  return new Set(rolled.map((idea) => idea.chords.sound));
}

test('draws only the sounds that can play without a download', () => {
  expect(chordSounds(() => true)).toContain(SPARE_KEYS.id);
  expect(chordSounds((sound) => sound.id !== SPARE_KEYS.id)).not.toContain(SPARE_KEYS.id);
});

test('a preset in its style gets only a sound that can play', () => {
  const { ideas: made } = ideas(TWO_KEYS, { isLoaded: (sound) => sound.id !== TEST_SOUND.id });

  made.loadPreset(AXIS);

  expect(lastOf(made).chords.sound).toBe(SPARE_KEYS.id);
});

test('does not draw a sound that is still arriving', async () => {
  const { s, studio, chooser } = gatedView();

  // The engine can say it holds a sound before its download has ended.
  vi.spyOn(s.engine, 'isLoaded').mockReturnValue(true);
  chooser.choose('chords', BIG_SOUND);
  await settle();

  const drawn = rolls(new Ideas(studio, chooser)).map((idea) => idea.chords.sound);

  expect(drawn).toContain(HUGE_SOUND.id);
  expect(drawn).not.toContain(BIG_SOUND.id);
});

test('names what an idea came from: the recipe, or the preset loaded', () => {
  const { studio, ideas: made } = ideas();

  made.roll();
  expect(studio.origin).toBe(lastOf(made).recipe.name);

  made.loadPreset(AXIS);
  expect(studio.origin).toBe(AXIS.name);

  made.rollStyle(lastOf(made).recipe.style);
  expect(studio.origin).toBe(lastOf(made).recipe.name);
});

test('the studio names a preset loaded without a style, and nothing after Roll chords', () => {
  const { studio } = ideas();

  studio.loadPreset(AXIS);
  expect(studio.origin).toBe(AXIS.name);

  studio.rollProgression();
  expect(studio.origin).toBeNull();
});
