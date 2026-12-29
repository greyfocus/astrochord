import { cellsPerCount } from '$core/time';
import type { Meter, StepCount } from '$core/time';

export type GridLine = 'bar' | 'half' | 'count' | 'step';

/** The line before a cell of the loop, when a bar has `cells`. Only a 6/8 bar has one for its halves. */
export function gridLine(cell: number, cells: StepCount, meter: Meter): GridLine {
  const within = cell % cells;

  if (within === 0) return 'bar';

  if (meter === '6/8' && within * 2 === cells) return 'half';

  return within % cellsPerCount(cells, meter) === 0 ? 'count' : 'step';
}
