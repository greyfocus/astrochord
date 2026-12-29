import { arpCells } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import { stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';

/** How many cells a bar of a part's own views has: the arpeggio's follow its rate. */
export function partCells(part: Part, arp: ArpSettings, meter: Meter): StepCount {
  return part === 'arp' ? arpCells(meter, arp.rate) : stepsPerBar(meter);
}

/** `partCells` of every part, as the page to print takes them. */
export function cellsOfParts(arp: ArpSettings, meter: Meter): Readonly<Record<Part, StepCount>> {
  const cells = PARTS.map((part) => [part, partCells(part, arp, meter)] as const);

  return Object.fromEntries(cells) as Record<Part, StepCount>;
}
