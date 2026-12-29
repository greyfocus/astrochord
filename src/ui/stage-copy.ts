import { parallelScale } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import { displayName } from '$core/theory';
import type { ChordKind } from '$core/theory';
import type { Settings } from '$state/settings';

import type { AudioStatus } from './audio-link.svelte.js';
import { keyName } from './scale-copy.js';

export const STATUS_TEXT: Readonly<Record<AudioStatus, string>> = {
  off: 'Sound starts with your first tap.',
  starting: 'Starting sound…',
  on: 'Sound on.',
  paused: 'Sound is paused. Tap a chord or Play to wake it.',
  failed: "Sound couldn't start. You can still build a progression.",
};

export const PROGRESSION_TITLE = 'Your progression';

export const EXPLAIN_BUTTON_LABEL = 'Explain the progression';

export const PLUS_LABEL = 'Add a chord';

export const START_HERE = 'Start here';

export const TRY_PRESET_LABEL = 'Try a preset';

export const TILE_HINT = 'Tap a chord to explore it.';

export const LANE_HINT = 'Tap a lane for its notes, its curve for its sound.';

export const ALL_OFF_NOTE = 'All parts are off. Turn one on to hear the loop.';

export const EMPTY_LANE_NOTE = 'Add chords to hear them here.';

export const PLAY_HINT = 'Add a chord to play.';

/** Closes a part's panel, from the play bar. */
export const BACK_LABEL = 'Back to the page';

export const MENU_LABEL = 'Menu';

/** The heading over the chord buttons: `Chords in C major`. */
export const chordsIn = (key: Key): string => `Chords in ${keyName(key)}`;

/** The borrowed row's title on wide screens: `Borrowed from C minor`. */
export const borrowedFrom = (key: Key): string =>
  `Borrowed from ${displayName(key.tonic)} ${parallelScale(key.scale)}`;

export const BORROWED_LABEL = 'Borrowed';

export const borrowedHint = (key: Key): string =>
  `Borrowed: taken from the parallel ${parallelScale(key.scale)} key, the ${parallelScale(key.scale)} key on the same home note, for a change of colour.`;

export const ABOUT_CHORDS_LABEL = 'About these chords';

export const KINDS_LABEL = 'Chords';

export const KIND_LABELS: Readonly<Record<ChordKind, string>> = {
  triad: 'Triads',
  seventh: 'Sevenths',
};

export const KINDS_HINT =
  'Triads are three-note chords; seventh chords add a fourth note for a richer, jazzier sound.';

export const NUMERALS_HINT =
  "Roman numerals count the chord's step in the key: I is home; capitals are major, small letters minor, ° diminished, ø half-diminished; ♭ or ♯ means a half step lower or higher than in the major scale.";

export const ADD_HINT = 'Tap to hear it and add it to the end.';

export const FULL_HINT = 'Full: remove a chord to add more.';

/** The text of the button that opens the key and tempo sheet: `C major · 96 · 4/4 ▾`. */
export function keyButtonLabel(settings: Settings, key: Key): string {
  return `${keyName(key)} · ${String(settings.tempo)} · ${settings.meter} ▾`;
}

/** Where the loop is: the playing bar (counted from 0) and its chord, else how many bars it has. */
export function positionLabel(bar: number | null, chords: readonly Chord[]): string {
  const count = chords.length;

  if (count === 0) return '';

  const chord = bar === null ? undefined : chords[bar];

  if (bar === null || chord === undefined)
    return `${String(count)} ${count === 1 ? 'bar' : 'bars'}`;

  return `Bar ${String(bar + 1)} of ${String(count)} · ${displayName(chord.symbol)}`;
}
