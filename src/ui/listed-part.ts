import type { Part, PitchedPart } from '$core/arrangement';

/** The order in which parts are taken as the one to outline and list. */
const LISTING_ORDER: readonly PitchedPart[] = ['chords', 'bass', 'arp'];

/** The part whose notes are outlined and listed: the first of these that is on. */
export const listedPartOf = (on: Readonly<Record<Part, boolean>>): PitchedPart | null =>
  LISTING_ORDER.find((part) => on[part]) ?? null;
