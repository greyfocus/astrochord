import type { Part, Sequence } from '$core/arrangement';

/** The loop with only one part's events, at the loop's full length. */
export function partSequence(sequence: Sequence, part: Part): Sequence {
  return { length: sequence.length, events: sequence.events.filter((e) => e.part === part) };
}
