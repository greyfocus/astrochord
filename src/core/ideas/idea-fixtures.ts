import { seconds } from '$core/time';
import { soundId } from '$core/sound';
import type { SoundFamily, SoundInfo } from '$core/sound';
import { midi } from '$core/theory';
import type { MidiRange } from '$core/theory';

import { RECIPES } from './recipes';
import type { Recipe, RecipeId } from './types';

/** For the tests that do not care how high or low the sound goes. */
const ANY_RANGE: MidiRange = { low: midi(36), high: midi(84) };

export function sound(id: string, family: SoundFamily, range = ANY_RANGE): SoundInfo {
  return {
    id: soundId(id),
    name: id,
    character: `The ${id}.`,
    family,
    range,
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
    credit: null,
  };
}

/** Two keys sounds, and one of each other family, the kits' too. */
export const PLAYABLE = [
  sound('piano', 'keys'),
  sound('organ', 'keys'),
  sound('pad', 'pad'),
  sound('pluck', 'pluck'),
  sound('bass', 'bass'),
  sound('room', 'acoustic-kit'),
  sound('machine', 'electronic-kit'),
  sound('dusty', 'lofi-kit'),
];

export function recipeOf(id: RecipeId): Recipe {
  return RECIPES.find((recipe) => recipe.id === id) as Recipe;
}
