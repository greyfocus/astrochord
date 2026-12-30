import { BASS_RHYTHMS } from '$core/bass';
import type { BassRhythm } from '$core/bass';
import { BEAT_GROUPS, sameInventedBar } from '$core/drums';
import type { BeatId } from '$core/drums';
import { SEED_LIMIT, pick, randomSeed, weightedPick } from '$core/random';
import type { Random } from '$core/random';
import { PATTERN_GROUPS, sameInvention } from '$core/rhythm';
import type { Meter } from '$core/time';
import { VOICING_STYLES } from '$core/voicing';

import type { ChordPartSettings, DrumPartSettings } from './parts';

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

/**
 * Another beat than the current one, each group as likely as another. Invent comes with a new
 * seed.
 */
export function rollBeat(
  settings: DrumPartSettings,
  random: Random,
  meter: Meter,
): Partial<DrumPartSettings> {
  // Weighed without the current beat, so that its group is as likely as ever.
  const others = Object.values(BEAT_GROUPS).flatMap((ids) => {
    const left = (ids as readonly BeatId[]).filter((beat) => beat !== settings.beat);

    return left.map((beat) => ({ beat, weight: 1 / left.length }));
  });
  const { beat } = weightedPick(random, others, (other) => other.weight);

  if (beat !== 'invent') return { beat };

  return { beat, ...rollInventedBeat(settings, random, meter) };
}

/** A new seed for Invent, whose bar differs in this meter from the current seed's; no bends. */
export function rollInventedBeat(
  settings: DrumPartSettings,
  random: Random,
  meter: Meter,
): Partial<DrumPartSettings> {
  const { seed } = settings;
  const same = (other: number) => sameInventedBar(other, seed, meter);

  return { seed: rollLineSeed(seed, random, same), bent: [] };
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
  const drawn = randomSeed(random);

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
