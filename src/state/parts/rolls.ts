import { BASS_RHYTHMS } from '$core/bass';
import type { BassRhythm } from '$core/bass';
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

/** A rhythm for the bass drawn at random, always a different one from the current. */
export function rollBassRhythm(current: BassRhythm, random: Random): BassRhythm {
  return pick(
    random,
    BASS_RHYTHMS.filter((rhythm) => rhythm !== current),
  );
}

/** A new seed for a part's random notes: an integer in range, never the current one. */
export function rollSeed(seed: number, random: Random): number {
  const drawn = Math.floor(random() * (SEED_LIMIT - 1));

  return drawn >= seed ? drawn + 1 : drawn;
}

/**
 * A new seed whose line differs from the one playing: one is drawn, then counted up from, so that
 * this ends whatever `random` gives. Some seed must give another line.
 */
export function rollLineSeed(
  seed: number,
  random: Random,
  sameLine: (seed: number) => boolean,
): number {
  let next = rollSeed(seed, random);

  while (next === seed || sameLine(next)) next = (next + 1) % SEED_LIMIT;

  return next;
}
