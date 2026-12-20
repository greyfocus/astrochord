import { SEED_LIMIT, pick } from '$core/random';
import type { Random } from '$core/random';
import { PATTERN_IDS } from '$core/rhythm';
import { VOICING_STYLES } from '$core/voicing';

import type { ChordPartSettings } from './parts';

type VoicingAndPattern = Pick<ChordPartSettings, 'voicing' | 'pattern'>;

/** A voicing and a pattern drawn at random, always a different pair from the current one. */
export function rollChordPart(settings: ChordPartSettings, random: Random): VoicingAndPattern {
  const pairs: VoicingAndPattern[] = VOICING_STYLES.flatMap((voicing) =>
    PATTERN_IDS.map((pattern) => ({ voicing, pattern })),
  );
  const others = pairs.filter(
    (pair) => pair.voicing !== settings.voicing || pair.pattern !== settings.pattern,
  );

  return pick(random, others);
}

/** A new seed for the arpeggiator's random notes and riff: an integer in range, never the current one. */
export function rollArpSeed(seed: number, random: Random): number {
  const drawn = Math.floor(random() * (SEED_LIMIT - 1));

  return drawn >= seed ? drawn + 1 : drawn;
}
