import type { Chord, Explanation, Key } from '$core/harmony';
import type { Preset } from '$core/presets';

/** A progression with why it works, as the explanation shows it. */
export interface Explained {
  readonly key: Key;
  readonly chords: readonly Chord[];
  readonly explanation: Explanation;
  readonly preset: Preset | null;
}
