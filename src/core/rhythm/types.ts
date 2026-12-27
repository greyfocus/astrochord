import type { Velocity } from '$core/sound';
import type { Meter, Step, StepCount } from '$core/time';

/**
 * Which notes of the voicing a hit plays: all, the lowest, all but the lowest, the lowest and
 * highest, those between, or one of them. An `index` counts from the lowest (0) and wraps past the
 * top. `nth` counts as Array.at does, from the lowest (0) or from the top (-1), and plays nothing
 * past the voicing's end.
 */
export type HitVoices =
  | 'all'
  | 'bass'
  | 'upper'
  | 'outer'
  | 'inner'
  | { readonly index: number }
  | { readonly nth: number };

/** One note-on within a bar: when it starts, how long it lasts, how hard and which notes. */
export interface Hit {
  readonly step: Step;
  readonly length: StepCount;
  readonly velocity: Velocity;
  readonly voices: HitVoices;
}

/** A pattern's display name and its hits in each meter. */
export interface PatternRow {
  readonly name: string;
  readonly hits: Readonly<Record<Meter, readonly Hit[]>>;
}
