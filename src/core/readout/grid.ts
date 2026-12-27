import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { PitchName } from '$core/theory';
import { cellOf, comparePlaces, position, runsPast, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

import { notesInBar } from './bars';
import { partSequence } from './parts';

/** A note counts as accented from this velocity up. */
const ACCENTED_FROM = 0.8;

/** One cell of a part's bar: what starts there, or whether notes carry on or nothing sounds. */
export interface GridCell {
  /** Its place in the bar, from 0. */
  readonly index: number;
  readonly kind: 'start' | 'held' | 'rest';
  /** The notes struck here, lowest first. */
  readonly names: readonly PitchName[];
  /** Whether those are every note the part plays in the bar. */
  readonly whole: boolean;
  readonly accent: boolean;
}

function lowestFirst(a: NoteEvent, b: NoteEvent): number {
  return a.pitch - b.pitch;
}

/** The cell `index` of the bar; `carried` says whether an earlier note still sounds in it. */
function cellAt(
  index: number,
  starting: readonly NoteEvent[],
  carried: boolean,
  pitchesInBar: number,
): GridCell {
  if (starting.length === 0) {
    return { index, kind: carried ? 'held' : 'rest', names: [], whole: false, accent: false };
  }

  return {
    index,
    kind: 'start',
    names: [...starting].sort(lowestFirst).map((e) => e.name),
    whole: new Set(starting.map((e) => e.pitch)).size === pitchesInBar,
    accent: starting.some((e) => e.velocity >= ACCENTED_FROM),
  };
}

/** A part's bar, counted from 0, in `cells` equal cells: how many cells the bar is shown in. */
export function gridCells(
  { sequence, part, bar, meter }: { sequence: Sequence; part: Part; bar: number; meter: Meter },
  cells: StepCount,
): readonly GridCell[] {
  const size = stepsPerBar(meter);
  const first = bar * cells;
  const events = partSequence(sequence, part).events;
  const placed = events.map((event) => ({ event, cell: cellOf(event.start, size, cells) }));
  const pitchesInBar = new Set(notesInBar(events, bar, size).map(({ event }) => event.pitch)).size;

  return Array.from({ length: cells }, (_, index) => {
    const starting = placed.filter(({ cell }) => cell === first + index).map(({ event }) => event);
    const from = position(((first + index) * size) / cells);

    const carried = events.some((e) => comparePlaces(e.start, from) < 0 && runsPast(e, from));

    return cellAt(index, starting, carried, pitchesInBar);
  });
}
