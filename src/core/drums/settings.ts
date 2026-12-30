/** What the drum part is set to play. */
import type { BeatId } from './beats';
import type { Drum } from './drums';

export const DRUM_SEED = 1;

/** Hits and Rotate in place of what the beat gives a drum; 0 hits is None. */
export interface BentDrum {
  readonly drum: Drum;
  readonly hits: number;
  readonly rotate: number;
}

export const MOST_DRUM_HITS = 16;

export interface DrumSettings {
  readonly beat: BeatId;
  readonly seed: number;
  /** Only the drums that are bent, each once, Kick first. */
  readonly bent: readonly BentDrum[];
}

export const DEFAULT_DRUMS: DrumSettings = { beat: 'rock', seed: DRUM_SEED, bent: [] };
