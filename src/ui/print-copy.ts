/** What the page to print and the Export card say, word for word from the spec's section 7. */
import { fittedRate } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { Part } from '$core/arrangement';
import type { StrumPace } from '$core/rhythm';
import type { Meter } from '$core/time';

import { DRUM_HEADING } from './drum-copy.js';
import { ARP_GATE_LABELS, LANE_NAMES } from './part-copy.js';
import { GAP_NAMES, shortGapPhrase } from './views-copy.js';

export const EXPORT_LABEL = 'Export';

export const PAGE_TO_PRINT = 'Page to print';

export const PAGE_HINT =
  'Every note, to read and enter in your DAW by hand. Print it, or save it as a PDF.';

export const OPEN_PAGE_LABEL = 'Open the page';

export const EVERY_PART_OFF = 'Every part is off.';

export const BACK_LABEL = 'Back to Astrochord';

export const PRINT_LABEL = 'Print or save as PDF';

export const PRINT_HINT =
  'For a PDF, choose Save as PDF there. On an iPhone or iPad, use its Share button.';

export const COPY_LABEL = 'Copy the address';

export const COPY_HINT = 'Paste it in Safari to print the page.';

export const COPIED = 'Copied.';

export const NOT_COPIED = "Couldn't copy the address.";

export const NO_LOOP = 'This page has no loop to show.';

export const NEWER_PAGE = 'This page is from a newer Astrochord. Reload it and try again.';

export const MIDDLE_C = 'C3 is middle C';

/** What beside a part's name is hard to see in its roll; empty when nothing is. */
export function partDetail(
  part: Part,
  { arp, meter, paces }: { arp: ArpSettings; meter: Meter; paces: readonly StrumPace[] },
): string {
  if (part === 'arp') return `${fittedRate(arp.rate, meter)}, ${ARP_GATE_LABELS[arp.gate]}`;

  const [most, short] = paces;

  if (most === undefined) return '';

  return `strummed, ${GAP_NAMES[most]} apart${shortGapPhrase(short)}`;
}

export const partName = (part: Part): string => LANE_NAMES[part];

/** The name of one part's roll on one line, its bars counted from 0. */
export function rollName(part: Part, bars: readonly number[]): string {
  const first = (bars[0] ?? 0) + 1;
  const last = (bars.at(-1) ?? 0) + 1;
  const which =
    first === last ? `bar ${String(first)}` : `bars ${String(first)} to ${String(last)}`;

  const whose = part === 'drums' ? DRUM_HEADING : partName(part);

  return `${whose} notes, ${which}`;
}
