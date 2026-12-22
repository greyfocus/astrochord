import type { Chord, Key } from '$core/harmony';
import { displayName } from '$core/theory';
import type { Settings } from '$state/settings';

import type { AudioStatus } from './audio-link.svelte.js';
import { SCALE_LABELS } from './scale-copy.js';

export const STATUS_TEXT: Readonly<Record<AudioStatus, string>> = {
  off: 'Sound starts with your first tap.',
  starting: 'Starting sound…',
  on: 'Sound on.',
  paused: 'Sound is paused. Tap a chord or Play to wake it.',
  failed: "Sound couldn't start. You can still build a progression.",
};

export const PROGRESSION_TITLE = 'Your progression';

export const EXPLAIN_BUTTON_LABEL = 'Explain the progression';

export const PLUS_TILE_LABEL = 'Add a chord';

export const EMPTY_ROW_NOTE = 'Tap a chord to start.';

export const TILE_HINT = 'Tap a chord to explore it.';

export const FULL_NOTE = 'Eight chords is the most.';

export const LANE_HINT = 'Tap a lane to change how it plays.';

export const EMPTY_LANE_NOTE = 'Add chords to hear them here.';

export const PLAY_HINT = 'Add a chord to play.';

/** The text of the button that opens the key and tempo sheet: `C major · 96 · 4/4 ▾`. */
export function keyButtonLabel(settings: Settings, key: Key): string {
  const scale = SCALE_LABELS[settings.scale].toLowerCase();

  return `${displayName(key.tonic)} ${scale} · ${String(settings.tempo)} · ${settings.meter} ▾`;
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
