/** Reads the stored drum settings field by field. */
import { BEAT_IDS, DRUMS, MOST_DRUM_HITS } from '$core/drums';
import type { BentDrum } from '$core/drums';
import { DEFAULT_PARTS } from '$state/parts';
import type { DrumPartSettings } from '$state/parts';

import { isRecord, oneOf, parseSeed, parseSound } from './fields';

/** A rotation moves a drum's hits on by less than the most cells a bar has. */
const MOST_ROTATE = MOST_DRUM_HITS - 1;

function isCount(value: unknown, most: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= most;
}

function parseBend(value: unknown): BentDrum | null {
  if (!isRecord(value)) return null;

  const { hits, rotate } = value;
  const drum = DRUMS.find((each) => each === value.drum);

  if (drum === undefined) return null;

  return isCount(hits, MOST_DRUM_HITS) && isCount(rotate, MOST_ROTATE)
    ? { drum, hits, rotate }
    : null;
}

/**
 * What is wrong is dropped, a drum given again too: a kept loop's list then differs from its
 * record, which calls it damaged.
 */
function parseBent(value: unknown): readonly BentDrum[] {
  if (!Array.isArray(value)) return [];

  const bends = (value as unknown[]).flatMap((entry) => parseBend(entry) ?? []);

  return bends.filter(({ drum }, at) => bends.findIndex((other) => other.drum === drum) === at);
}

export function parseDrums(value: unknown): DrumPartSettings {
  const defaults = DEFAULT_PARTS.drums;

  if (!isRecord(value)) return defaults;

  return {
    on: typeof value.on === 'boolean' ? value.on : defaults.on,
    beat: oneOf(BEAT_IDS, value.beat, defaults.beat),
    seed: parseSeed(value.seed, defaults.seed),
    sound: parseSound(value.sound),
    bent: parseBent(value.bent),
  };
}
