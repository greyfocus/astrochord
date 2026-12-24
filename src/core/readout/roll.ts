import type { Sequence } from '$core/arrangement';
import { MIDI_RANGE, SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { Midi, MidiRange, PitchName } from '$core/theory';
import { comparePlaces, duration } from '$core/time';
import type { Duration } from '$core/time';
import { pitchSpan } from './spans';

/** A roll shows at least an octave of rows. */
const MIN_ROWS = SEMITONES_PER_OCTAVE;

/** A semitone of air below the lowest note and above the highest. */
const MARGIN_ROWS = 1;

/** The rows of a part's roll, one per semitone; null when nothing plays. */
export function rollRows(sequence: Sequence): MidiRange | null {
  const span = pitchSpan(sequence);

  if (span === null) return null;

  const rows = span.high - span.low + 1 + 2 * MARGIN_ROWS;
  const missing = Math.max(0, MIN_ROWS - rows);
  const low = span.low - MARGIN_ROWS - Math.floor(missing / 2);
  const high = span.high + MARGIN_ROWS + Math.ceil(missing / 2);

  // At either end of MIDI the rows that do not fit move to the other side.
  return {
    low: midi(Math.max(MIDI_RANGE.low, Math.min(low, MIDI_RANGE.high - MIN_ROWS + 1))),
    high: midi(Math.min(MIDI_RANGE.high, Math.max(high, MIDI_RANGE.low + MIN_ROWS - 1))),
  };
}

/** The spelling that most of the names have, the first of those on a tie. */
function mostUsed(names: readonly PitchName[]): PitchName {
  const uses = (name: PitchName): number => names.filter((other) => other === name).length;

  return names.reduce((best, name) => (uses(name) > uses(best) ? name : best));
}

/** For each key the loop plays, its name as spelled most; on a tie, the one that starts first. */
export function keyNames(sequence: Sequence): ReadonlyMap<Midi, PitchName> {
  const byPitch = new Map<Midi, PitchName[]>();

  for (const { pitch, name } of sequence.events) {
    byPitch.set(pitch, [...(byPitch.get(pitch) ?? []), name]);
  }

  return new Map([...byPitch].map(([pitch, names]) => [pitch, mostUsed(names)]));
}

/** Per event, the steps from its start to the next start at its pitch, or to the loop's end. */
export function roomAfter(sequence: Sequence): readonly Duration[] {
  return sequence.events.map((event) => {
    const next = sequence.events.find(
      (e) => e.pitch === event.pitch && comparePlaces(e.start, event.start) > 0,
    );

    return duration((next?.start ?? sequence.length) - event.start);
  });
}
