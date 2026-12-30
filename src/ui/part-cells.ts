import { arpCells } from '$core/arpeggio';
import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import { beatCells } from '$core/drums';
import { stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';
import type { Parts } from '$state/parts';

/** The settings that say how fine a part's grid is. */
type GridSettings = Pick<Parts, 'arp' | 'drums'>;

/**
 * How many cells a bar of a part's own views has: the arpeggio's follow its rate, and the drums'
 * their beat.
 */
export function partCells(part: Part, parts: GridSettings, meter: Meter): StepCount {
  if (part === 'drums') return beatCells(parts.drums, meter);

  return part === 'arp' ? arpCells(meter, parts.arp.rate) : stepsPerBar(meter);
}

/** `partCells` of every part, as the page to print takes them. */
export function cellsOfParts(parts: GridSettings, meter: Meter): Readonly<Record<Part, StepCount>> {
  const cells = PARTS.map((part) => [part, partCells(part, parts, meter)] as const);

  return Object.fromEntries(cells) as Record<Part, StepCount>;
}
