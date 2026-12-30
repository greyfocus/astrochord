/** One bar of drums: reading a written one, and the hits a bar gives. */
import { METERS, cellsPerBeat, duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Duration, Meter, Position, StepCount } from '$core/time';

import { BEAT_TABLE } from './beat-table';
import type { WrittenBeatId } from './beats';
import { DRUMS } from './drums';
import type { Drum, Strength } from './drums';

/** What one drum plays in each cell of a bar, null for silence. */
export type DrumRow = readonly (Strength | null)[];

/** One bar on its own grid of cells: what each drum plays in each, null for silence. */
export interface DrumBar {
  readonly cells: StepCount;
  readonly rows: Readonly<Partial<Record<Drum, DrumRow>>>;
}

/** A hit of the bar; places are exact divisions, as ADR 0028 asks. */
export interface DrumHit {
  readonly drum: Drum;
  readonly start: Position;
  readonly length: Duration;
  readonly strength: Strength;
}

const STRENGTHS: Readonly<Partial<Record<string, Strength>>> = {
  X: 'loud',
  x: 'normal',
  o: 'soft',
};

export function writtenBar(beat: WrittenBeatId, meter: Meter): DrumBar {
  let cells = 0;
  const rows: Partial<Record<Drum, DrumRow>> = {};

  for (const line of BEAT_TABLE[beat].trim().split('\n')) {
    const [drum, ...bars] = line.trim().split(/\s{2,}/);
    const marks = Array.from((bars[METERS.indexOf(meter)] ?? '').replaceAll(' ', ''));

    if (marks.length === 0) continue;

    cells = marks.length;
    rows[drum as Drum] = marks.map((mark) => STRENGTHS[mark] ?? null);
  }

  return { cells: stepCount(cells), rows };
}

const strikes = (bar: DrumBar, drum: Drum, at: number): boolean => Boolean(bar.rows[drum]?.[at]);

/** The cells an open hat rings for: up to the next hat, a beat at most, never past the bar. */
function ringCells(bar: DrumBar, from: number, meter: Meter): number {
  const most = Math.min(cellsPerBeat(bar.cells, meter), bar.cells - from);
  let cells = 1;

  while (cells < most && !strikes(bar, 'open', from + cells)) {
    if (strikes(bar, 'closed', from + cells)) break;

    cells += 1;
  }

  return cells;
}

/** The hit of one drum in one cell, unless it is silent there or gives way to the open hat. */
function hitAt(bar: DrumBar, drum: Drum, at: number, meter: Meter): DrumHit | null {
  const strength = bar.rows[drum]?.[at];

  if (!strength || (drum === 'closed' && strikes(bar, 'open', at))) return null;

  const steps = stepsPerBar(meter);
  const cells = drum === 'open' ? ringCells(bar, at, meter) : 1;

  return {
    drum,
    start: position((at * steps) / bar.cells),
    length: duration((cells * steps) / bar.cells),
    strength,
  };
}

/** The bar's hits in the order they start, those that start together from the top down. */
export function hitsOf(bar: DrumBar, meter: Meter): readonly DrumHit[] {
  return Array.from({ length: bar.cells }, (_, at) => at).flatMap((at) =>
    DRUMS.flatMap((drum) => hitAt(bar, drum, at, meter) ?? []),
  );
}
