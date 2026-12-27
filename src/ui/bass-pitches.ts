import { bassLine } from '$core/bass';
import type { BassLineInput } from '$core/bass';

/** The pitches of a loop's bass line, as one string to compare. */
export function walkingPitches(input: BassLineInput): string {
  return bassLine(input)
    .map((bar) => bar.map((bass) => bass.note.pitch).join())
    .join(';');
}
