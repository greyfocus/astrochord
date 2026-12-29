import { bassLine } from '$core/bass';
import type { BassLineInput } from '$core/bass';
import type { Random } from '$core/random';
import { rollBassRhythm, rollLineSeed, rollSeed } from '$state/parts';
import type { BassPartSettings } from '$state/parts';

type Line = Omit<BassLineInput, 'seed' | 'settings'> & { readonly settings: BassPartSettings };

/** The pitches of a loop's bass line, as one string to compare. */
function walkingPitches(input: BassLineInput): string {
  return bassLine(input)
    .map((bar) => bar.map((bass) => bass.note.pitch).join())
    .join(';');
}

/** Walking draws another line through the chords; the other patterns, another rhythm. */
export function rolledBass(line: Line, random: Random): Partial<BassPartSettings> {
  const { pattern, rhythm, seed } = line.settings;

  if (pattern !== 'walking') return { rhythm: rollBassRhythm(rhythm, random) };

  if (line.chords.length === 0) return { seed: rollSeed(seed, random) };

  const playing = walkingPitches({ ...line, seed });
  const sameLine = (other: number) => walkingPitches({ ...line, seed: other }) === playing;

  return { seed: rollLineSeed(seed, random, sameLine) };
}
