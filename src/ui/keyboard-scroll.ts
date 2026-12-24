import type { Midi, MidiRange } from '$core/theory';

import { keyShapes } from './keys.js';

/** The white keys wholly to the left of a key, so that it shows whole when they are scrolled past. */
export function whiteKeysBelow(range: MidiRange, pitch: Midi): number {
  const key = keyShapes(range).find((each) => each.pitch === pitch);

  if (key === undefined) return 0;

  // A black key starts over the white key before it.
  return key.black ? key.whiteBefore - 1 : key.whiteBefore;
}
