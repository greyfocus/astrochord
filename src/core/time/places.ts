/**
 * The comparisons of fractional times (ADR 0028). A start computed as one division is exact on a
 * whole step, but an end is a sum and may miss the next start by a rounding error.
 */
import { step } from './time';
import type { Duration, Position, Step, StepCount } from './time';

/** In steps, far below the shortest note: places this close are the same place. */
const TOLERANCE = 1e-6;

/** Whether a note sounds at a place: started at or before it, not yet ended. */
export function covers(note: { start: Position; length: Duration }, at: Position): boolean {
  return note.start <= at + TOLERANCE && runsPast(note, at);
}

/** Whether a note goes on past a place where another starts. */
export function runsPast(note: { start: Position; length: Duration }, at: Position): boolean {
  return note.start + note.length > at + TOLERANCE;
}

/** The whole step a place falls in. */
export function stepOf(at: Position): Step {
  return step(Math.floor(at + TOLERANCE));
}

/** Which of `cells` equal cells of a span of `size` steps a place, counted from its start, falls in. */
export function cellOf(within: Position, size: StepCount, cells: StepCount): number {
  return Math.floor(((within + TOLERANCE) * cells) / size);
}

/** Orders two places, or two lengths; 0 when they are the same but for rounding. */
export function comparePlaces(a: Position, b: Position): number;
export function comparePlaces(a: Duration, b: Duration): number;

export function comparePlaces(a: number, b: number): number {
  return Math.abs(a - b) <= TOLERANCE ? 0 : a - b;
}
