/**
 * Each recipe's drums and swing, spec section 8 of the drum part; the first beat, and its first
 * swing, are a preset's.
 */
import type { BeatId } from '$core/drums';
import { FULL_SWING, LIGHT_SWING, NO_SWING, SLIGHT_SWING } from '$core/swing';
import type { Swing } from '$core/swing';

import type { BeatChoice, OneOf, Recipe, RecipeId } from './types';

const beat = (id: BeatId, ...swings: OneOf<Swing>): BeatChoice => ({ beat: id, swings });

/** A beat played straight, as one that no swing would move must be. */
const straight = (id: BeatId): BeatChoice => beat(id, NO_SWING);

export const RECIPE_DRUMS: Readonly<Record<RecipeId, Recipe['drums']>> = {
  'bright-pop': {
    beats: [straight('rock'), straight('four-on-the-floor')],
    family: 'acoustic-kit',
  },
  'slow-ballad': { beats: [straight('sparse'), straight('half-time')], family: 'acoustic-kit' },
  'driving-rock': { beats: [straight('rock'), straight('half-time')], family: 'acoustic-kit' },
  'slow-six-eight': { beats: [straight('shuffle'), straight('rock')], family: 'acoustic-kit' },
  'walking-trio': { beats: [straight('swing-ride')], family: 'acoustic-kit' },
  'jazz-waltz': { beats: [straight('swing-ride')], family: 'acoustic-kit' },
  'slow-groove': {
    beats: [beat('boom-bap', LIGHT_SWING, FULL_SWING), beat('funk', LIGHT_SWING, FULL_SWING)],
    family: 'lofi-kit',
  },
  'warm-pads': { beats: [straight('half-time'), straight('one-drop')], family: 'electronic-kit' },
  'late-night-keys': {
    beats: [beat('boom-bap', FULL_SWING, LIGHT_SWING), straight('sparse')],
    family: 'lofi-kit',
  },
  'drifting-notes': {
    beats: [beat('bossa', SLIGHT_SWING, LIGHT_SWING), beat('boom-bap', SLIGHT_SWING, LIGHT_SWING)],
    family: 'lofi-kit',
  },
  'dance-arpeggio': { beats: [straight('four-on-the-floor')], family: 'electronic-kit' },
  'club-stabs': {
    beats: [
      beat('breakbeat', NO_SWING, LIGHT_SWING),
      beat('two-step', NO_SWING, LIGHT_SWING),
      beat('dembow', NO_SWING, LIGHT_SWING),
    ],
    family: 'electronic-kit',
  },
};
