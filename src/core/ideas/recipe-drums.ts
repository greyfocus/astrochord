/** Each recipe's drums, spec section 8 of the drum part; the first beat is a preset's. */
import type { Recipe, RecipeId } from './types';

export const RECIPE_DRUMS: Readonly<Record<RecipeId, Recipe['drums']>> = {
  'bright-pop': { beats: ['rock', 'four-on-the-floor'], family: 'acoustic-kit' },
  'slow-ballad': { beats: ['sparse', 'half-time'], family: 'acoustic-kit' },
  'driving-rock': { beats: ['rock', 'half-time'], family: 'acoustic-kit' },
  'slow-six-eight': { beats: ['shuffle', 'rock'], family: 'acoustic-kit' },
  'walking-trio': { beats: ['swing-ride'], family: 'acoustic-kit' },
  'jazz-waltz': { beats: ['swing-ride'], family: 'acoustic-kit' },
  'slow-groove': { beats: ['boom-bap', 'funk'], family: 'lofi-kit' },
  'warm-pads': { beats: ['half-time', 'one-drop'], family: 'electronic-kit' },
  'late-night-keys': { beats: ['boom-bap', 'sparse'], family: 'lofi-kit' },
  'drifting-notes': { beats: ['bossa', 'boom-bap'], family: 'lofi-kit' },
  'dance-arpeggio': { beats: ['four-on-the-floor'], family: 'electronic-kit' },
  'club-stabs': { beats: ['breakbeat', 'two-step', 'dembow'], family: 'electronic-kit' },
};
