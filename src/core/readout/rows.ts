/** The rows of a part's roll, from the top. */
import type { Part, Sequence } from '$core/arrangement';
import { DRUMS, DRUM_KEYS } from '$core/drums';
import { MIDI_RANGE, SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { Midi } from '$core/theory';

import { partSequence } from './parts';
import { pitchSpan } from './spans';

/** A melodic roll shows at least an octave of rows. */
const MIN_ROWS = SEMITONES_PER_OCTAVE;

/** A semitone of air below the lowest note and above the highest. */
const MARGIN_ROWS = 1;

/** One row per semitone around the notes; null with no notes. */
function semitoneRows(sequence: Sequence): readonly Midi[] | null {
  const span = pitchSpan(sequence);

  if (span === null) return null;

  const rows = span.high - span.low + 1 + 2 * MARGIN_ROWS;
  const missing = Math.max(0, MIN_ROWS - rows);
  const under = span.low - MARGIN_ROWS - Math.floor(missing / 2);
  const over = span.high + MARGIN_ROWS + Math.ceil(missing / 2);
  // At either end of MIDI the rows that do not fit move to the other side.
  const low = Math.max(MIDI_RANGE.low, Math.min(under, MIDI_RANGE.high - MIN_ROWS + 1));
  const high = Math.min(MIDI_RANGE.high, Math.max(over, MIDI_RANGE.low + MIN_ROWS - 1));

  return Array.from({ length: high - low + 1 }, (_, i) => midi(high - i));
}

/** A row for each drum that plays and none for the others; null with none playing. */
function drumRows({ events }: Sequence): readonly Midi[] | null {
  const struck = new Set(events.map(({ pitch }) => pitch));
  const rows = DRUMS.map((drum) => DRUM_KEYS[drum]).filter((key) => struck.has(key));

  return rows.length === 0 ? null : rows;
}

/** The rows of a part's roll: semitones, or for the drums each one that plays. */
export function rollRows(sequence: Sequence, part: Part): readonly Midi[] | null {
  const own = partSequence(sequence, part);

  return part === 'drums' ? drumRows(own) : semitoneRows(own);
}
