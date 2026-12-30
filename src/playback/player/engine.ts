import type { Midi } from '$core/theory';
import type { Seconds } from '$core/time';
import type { Articulation, Envelope, SoundId, SoundInfo, Velocity } from '$core/sound';
import type { Channel } from './channels';

/** One note for an engine, timed on the shared audio clock (ADR 0022). */
export interface SoundNote {
  readonly channel: Channel;
  readonly sound: SoundId;
  readonly pitch: Midi;
  readonly velocity: Velocity;
  readonly time: Seconds;
  readonly duration: Seconds;
  readonly articulation: Articulation;
  /** How the note starts and fades; it keeps it to its end (ADR 0032). */
  readonly envelope: Envelope;
}

export interface LoadOptions {
  /** Called with a fraction from 0 to 1. */
  readonly onProgress?: (fraction: number) => void;
  readonly signal?: AbortSignal;
}

/** Makes sound from notes the player hands it ahead of time (ADR 0021, 0022). */
export interface SoundEngine {
  readonly defaultSound: SoundId;
  sounds(): readonly SoundInfo[];
  load(sound: SoundId, options?: LoadOptions): Promise<void>;
  /** Drops the sound and ends its notes, but for a kit's hits: what rings of one rings on. */
  unload(sound: SoundId): void;
  isLoaded(sound: SoundId): boolean;
  /**
   * Sets a channel's linear gain, from 0 to 1; it starts at 1. It works before any sound is
   * loaded, reaches the notes already sounding and holds for later ones in any sound, moving
   * over a few hundredths of a second so that it does not click (ADR 0027). `at`, when given, is
   * when the change starts; a later call for the channel takes its place.
   */
  setGain(channel: Channel, gain: number, at?: Seconds): void;
  /**
   * Throws an Error when the sound is not loaded. A note on a pitch still sounding in the same
   * channel and sound first releases the earlier one at the new start, whichever order the notes
   * arrive in (see NoteLedger). The note's envelope is applied as it is given. When its release is
   * longer than the sound's own, a later note on the pitch also takes over what still rings of it,
   * held or ended: it fades over the later note's attack, from 0.1 to 0.4 seconds (ADR 0032).
   *
   * A kit's hit is another matter (ADR 0038): it sounds until it has died away, and neither its
   * note's end nor another hit on its key ends it. Only the open hat ends with its note.
   */
  play(note: SoundNote): void;
  /** Drops the notes whose time is at or after `time`. */
  cancelFrom(time: Seconds): void;
  /**
   * Releases the notes sounding at `time`, as if they ended then. A note starting exactly at
   * `time` is left to `cancelFrom`, so stopping calls both: together they end every note still
   * sounding after `time`. With a channel, only that channel's notes are released (ADR 0024, 0027).
   * A kit's hits that still ring are silenced quickly too, though their notes may have ended
   * (ADR 0038).
   */
  releaseAll(time: Seconds, channel?: Channel): void;
  dispose(): void;
}

/** What the wiring gives every engine: the one context and where to send sound. */
export interface EngineSetup {
  readonly context: AudioContext;
  readonly output: AudioNode;
}

/** The audio clock. */
export interface Clock {
  now(): Seconds;
}

/** Calls a function again and again until stopped. */
export interface Ticker {
  start(tick: () => void): void;
  stop(): void;
}
