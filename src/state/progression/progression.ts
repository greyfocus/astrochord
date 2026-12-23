import type { PositionMap } from '$core/arrangement';
import type { ChordRef } from '$core/harmony';
import { step, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

/** The chords of a loop, one per bar, as references to scale degrees. */
export type Progression = readonly ChordRef[];

/** How many chords a progression holds at most. */
export const MAX_CHORDS = 16;

export function isFull(progression: Progression): boolean {
  return progression.length >= MAX_CHORDS;
}

/** Whether an index is a whole number inside the progression. */
export function isIndex(progression: Progression, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < progression.length;
}

/** Appends a chord; returns the same progression when it is full. */
export function addChord(progression: Progression, ref: ChordRef): Progression {
  return isFull(progression) ? progression : [...progression, ref];
}

/** Inserts a chord at an index (0 to the length); returns the same progression when full or the index is bad. */
export function insertChord(progression: Progression, index: number, ref: ChordRef): Progression {
  if (isFull(progression) || !(index === progression.length || isIndex(progression, index))) {
    return progression;
  }

  return [...progression.slice(0, index), ref, ...progression.slice(index)];
}

/** Removes the chord at an index; returns the same progression for an index out of range. */
export function removeChord(progression: Progression, index: number): Progression {
  if (!isIndex(progression, index)) return progression;

  return progression.filter((_, i) => i !== index);
}

/** Moves a chord to a new index; returns the same progression for equal or bad indices. */
export function moveChord(progression: Progression, from: number, to: number): Progression {
  if (from === to || !isIndex(progression, from) || !isIndex(progression, to)) return progression;

  const rest = progression.filter((_, i) => i !== from);
  const moved = progression[from];

  if (moved === undefined) return progression;

  return [...rest.slice(0, to), moved, ...rest.slice(to)];
}

/** Where a bar sits after another is removed; `null` for the removed bar. */
export function barAfterRemoval(bar: number, removed: number): number | null {
  if (bar === removed) return null;

  return bar > removed ? bar - 1 : bar;
}

/** Where a bar sits after a chord is inserted at an index. */
export function barAfterInsert(bar: number, index: number): number {
  return bar < index ? bar : bar + 1;
}

/** Where a bar sits after the chord at `from` moves to `to`. */
export function barAfterMove(bar: number, from: number, to: number): number {
  if (bar === from) return to;

  if (from < to && bar > from && bar <= to) return bar - 1;

  if (from > to && bar >= to && bar < from) return bar + 1;

  return bar;
}

function mapBar(from: Meter, to: Meter, toBar: (bar: number) => number | null): PositionMap {
  const stepsBefore = stepsPerBar(from);
  const stepsAfter = stepsPerBar(to);

  return (position) => {
    const bar = toBar(Math.floor(position / stepsBefore));

    if (bar === null) return null;

    return step(bar * stepsAfter + Math.min(position % stepsBefore, stepsAfter - 1));
  };
}

/** The loop position after a bar is removed: the step in the bar is kept. */
export function followRemoval(removed: number, meter: Meter): PositionMap {
  return mapBar(meter, meter, (bar) => barAfterRemoval(bar, removed));
}

/** The loop position after a chord is inserted: the step in the bar is kept. */
export function followInsert(index: number, meter: Meter): PositionMap {
  return mapBar(meter, meter, (bar) => barAfterInsert(bar, index));
}

/** The loop position after a chord moves: the step in the bar is kept. */
export function followMove(from: number, to: number, meter: Meter): PositionMap {
  return mapBar(meter, meter, (bar) => barAfterMove(bar, from, to));
}

/** The loop position after a meter change: the bar is kept, the step clamped to the new bar. */
export function followMeter(before: Meter, after: Meter): PositionMap {
  return mapBar(before, after, (bar) => bar);
}
