/** The size of a step and of a row in the large roll, in pixels. */
import { stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

/** Narrower steps only where one bar would not fit; wider ones would stretch a short loop. */
const STEP_WIDTHS = { least: 18, most: 48 };

/** Rows are higher than this only for large text. */
const ROW_HEIGHTS = { least: 20, most: 36 };

/** As many whole bars as fit in the room right of the keyboard, never fewer than one. */
export function stepWidth(room: number, bars: number, meter: Meter): number {
  const size = stepsPerBar(meter);
  const fitting = Math.max(1, Math.floor(room / (STEP_WIDTHS.least * size)));

  return Math.min(STEP_WIDTHS.most, room / (Math.min(fitting, bars) * size));
}

/** The rows fill the room under the ruler; one is never lower than `line`, a line of its names. */
export function rowHeight(room: number, rows: number, line: number): number {
  const least = Math.max(ROW_HEIGHTS.least, line);
  const most = Math.max(ROW_HEIGHTS.most, line);

  return Math.min(most, Math.max(least, room / rows));
}
