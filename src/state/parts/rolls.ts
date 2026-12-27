import { BASS_RHYTHMS } from '$core/bass';
import type { BassRhythm } from '$core/bass';
import { SEED_LIMIT, pick, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { PATTERN_GROUPS, sameInvention } from '$core/rhythm';
import type { Meter } from '$core/time';
import { VOICING_STYLES } from '$core/voicing';

import type { ChordPartSettings } from './parts';

/** Each rhythm with its weight: its group's weights add up to 1, so no group crowds out another. */
const RHYTHM_WEIGHTS = Object.values(PATTERN_GROUPS).flatMap((ids) =>
  ids.map((pattern) => ({ pattern, weight: 1 / ids.length })),
);

/**
 * A voicing and a pattern drawn at random, always a different pair from the current one. Every
 * voicing is as likely as another, and so is every group of patterns. Invent comes with a new
 * pattern.
 */
export function rollChordPart(
  settings: ChordPartSettings,
  random: Random,
  meter: Meter,
): Partial<ChordPartSettings> {
  const pairs = VOICING_STYLES.flatMap((voicing) =>
    RHYTHM_WEIGHTS.map(({ pattern, weight }) => ({ voicing, pattern, weight })),
  );
  const others = pairs.filter(
    (pair) => pair.voicing !== settings.voicing || pair.pattern !== settings.pattern,
  );
  const { voicing, pattern } = weightedPick(random, others, (pair) => pair.weight);

  if (pattern !== 'invent') return { voicing, pattern };

  return { voicing, pattern, ...rollInvention(settings, random, meter) };
}

/** A new seed for Invent, whose pattern differs in this meter from the current seed's. */
export function rollInvention(
  settings: ChordPartSettings,
  random: Random,
  meter: Meter,
): Pick<ChordPartSettings, 'seed'> {
  const { seed } = settings;

  return { seed: rollLineSeed(seed, random, (other) => sameInvention(other, seed, meter)) };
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
