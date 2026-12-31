/** The large roll's time lines, one path for each kind of line, the fainter first. */
import { gridLine } from '$core/readout';
import type { GridLine } from '$core/readout';
import { swung } from '$core/swing';
import type { Swing } from '$core/swing';
import { position, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

export function linePaths({
  length,
  rows,
  meter,
  cells,
  swing,
}: {
  readonly length: StepCount;
  /** How many rows the lines cross. */
  readonly rows: number;
  readonly meter: Meter;
  /** How many cells a bar is shown in: a line stands before each. */
  readonly cells: StepCount;
  /** The part's own, which moves the lines within a pair as it moves the notes. */
  readonly swing: Swing;
}): readonly (readonly [string, string])[] {
  const paths: Record<GridLine, string> = { step: '', count: '', half: '', bar: '' };
  const size = stepsPerBar(meter);

  for (let cell = 0; cell < (length / size) * cells; cell += 1) {
    const at = swung(position((cell * size) / cells), swing);

    paths[gridLine(cell, cells, meter)] += `M${String(at)} 0V${String(rows)}`;
  }

  return Object.entries(paths);
}
