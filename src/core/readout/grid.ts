import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { PitchName } from '$core/theory';
import { step, stepsPerBar } from '$core/time';
import type { Meter, Step } from '$core/time';
import { partSequence } from './parts';

/** A note counts as accented from this velocity up. */
const ACCENTED_FROM = 0.8;

/** One step of a part's bar: what starts there, or whether notes carry on or nothing sounds. */
export interface GridCell {
  readonly step: Step;
  readonly kind: 'start' | 'held' | 'rest';
  /** The notes starting here, lowest first. */
  readonly names: readonly PitchName[];
  /** Whether those are every note the part plays in the bar. */
  readonly whole: boolean;
  readonly accent: boolean;
}

function lowestFirst(a: NoteEvent, b: NoteEvent): number {
  return a.pitch - b.pitch;
}

/** The cell at the loop step `at`, shown as step `index` of the bar. */
function cellAt(
  index: number,
  at: number,
  events: readonly NoteEvent[],
  pitchesInBar: number,
): GridCell {
  const starting = events.filter((e) => e.step === at).sort(lowestFirst);
  const covering = events.some((e) => e.step < at && at < e.step + e.length);

  if (starting.length === 0) {
    const kind = covering ? 'held' : 'rest';

    return { step: step(index), kind, names: [], whole: false, accent: false };
  }

  return {
    step: step(index),
    kind: 'start',
    names: starting.map((e) => e.name),
    whole: starting.length === pitchesInBar,
    accent: starting.some((e) => e.velocity >= ACCENTED_FROM),
  };
}

/** One cell per step of a part's bar; the bar counts from 0. */
export function gridCells(
  sequence: Sequence,
  part: Part,
  bar: number,
  meter: Meter,
): readonly GridCell[] {
  const size = stepsPerBar(meter);
  const first = bar * size;
  const events = partSequence(sequence, part).events;
  const inBar = events.filter((e) => e.step >= first && e.step < first + size);
  const pitchesInBar = new Set(inBar.map((e) => e.pitch)).size;

  return Array.from({ length: size }, (_, i) => cellAt(i, first + i, events, pitchesInBar));
}
