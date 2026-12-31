import type { PresetStyle } from '$core/presets';

import { STYLE_LABELS } from './preset-copy.js';

/** The button that draws a whole new loop. */
export const NEW_IDEA_LABEL = 'New idea';

export const NEW_IDEA_HINT = 'New idea: chords with a tempo, rhythms and sounds to match.';

/** The button that begins again from nothing. */
export const CLEAR_ALL_LABEL = 'Clear all';

export const CLEAR_ALL_HINT =
  'Clear all: an empty loop with only the chords on, as on your first visit. ' +
  'Your saved loops stay.';

/** Said on the stage after a new idea, before its Undo. */
export const ideaLine = (name: string): string => `New idea: ${name}.`;

/** The presets' switch, and the hint under it while it is on. */
export const PLAY_IN_STYLE_LABEL = 'Play it in its style';

export const PLAY_IN_STYLE_HINT =
  'Also sets the tempo, time signature, rhythms and sounds to suit the style.';

/** The button that draws a new loop in the chosen style. */
export const styleIdeaLabel = (style: PresetStyle): string => `New ${STYLE_LABELS[style]} idea`;
