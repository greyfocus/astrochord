import type { Velocity } from '$core/sound';
import type { Step, StepCount } from '$core/time';
import type { VoicedNote } from '$core/voicing';

/** Which notes the bass plays. */
export const BASS_PATTERNS = ['root', 'root-fifth', 'octaves', 'walking'] as const;

export type BassPattern = (typeof BASS_PATTERNS)[number];

/** When the bass plays them. */
export const BASS_RHYTHMS = ['held', 'beat', 'eighths', 'offbeat', 'push'] as const;

export type BassRhythm = (typeof BASS_RHYTHMS)[number];

export interface BassSettings {
  readonly pattern: BassPattern;
  readonly rhythm: BassRhythm;
  /** Whether Walking may leave the bar's scale to lead into the next chord. */
  readonly outsideNotes: boolean;
}

export const DEFAULT_BASS: BassSettings = { pattern: 'root', rhythm: 'beat', outsideNotes: true };

/** The default seed of the bass line. */
export const BASS_SEED = 1;

/** One bass note; the step is counted within the bar. */
export interface BassNote {
  readonly step: Step;
  readonly length: StepCount;
  readonly velocity: Velocity;
  readonly note: VoicedNote;
}
