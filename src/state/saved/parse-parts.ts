import {
  ARP_GATES,
  ARP_MODES,
  ARP_OCTAVES,
  ARP_RATES,
  ARP_SEED,
  isArpHits,
  isArpRotate,
} from '$core/arpeggio';
import { isSeed } from '$core/random';
import { PATTERN_IDS } from '$core/rhythm';
import { isLevel, soundId } from '$core/sound';
import type { Level, SoundId } from '$core/sound';
import { VOICING_STYLES } from '$core/voicing';
import { DEFAULT_PARTS } from '$state/parts';
import type { ArpPartSettings, ChordPartSettings, Parts } from '$state/parts';
import { isRecord, oneOf } from './fields';

/** A sound id of the right shape is kept; the page checks it against the catalogue. */
function parseSound(value: unknown): SoundId | null {
  if (typeof value !== 'string') return null;

  try {
    return soundId(value);
  } catch {
    return null;
  }
}

function parseSeed(value: unknown): number {
  return isSeed(value) ? value : ARP_SEED;
}

function parseChords(value: unknown): ChordPartSettings {
  const defaults = DEFAULT_PARTS.chords;

  if (!isRecord(value)) return defaults;

  return {
    on: typeof value.on === 'boolean' ? value.on : defaults.on,
    voicing: oneOf(VOICING_STYLES, value.voicing, defaults.voicing),
    voiceLeading:
      typeof value.voiceLeading === 'boolean' ? value.voiceLeading : defaults.voiceLeading,
    pattern: oneOf(PATTERN_IDS, value.pattern, defaults.pattern),
    sound: parseSound(value.sound),
  };
}

function parseArp(value: unknown): ArpPartSettings {
  const defaults = DEFAULT_PARTS.arp;

  if (!isRecord(value)) return defaults;

  return {
    on: typeof value.on === 'boolean' ? value.on : defaults.on,
    mode: oneOf(ARP_MODES, value.mode, defaults.mode),
    rate: oneOf(ARP_RATES, value.rate, defaults.rate),
    octaves: oneOf(ARP_OCTAVES, value.octaves, defaults.octaves),
    gate: oneOf(ARP_GATES, value.gate, defaults.gate),
    hits: isArpHits(value.hits) ? value.hits : defaults.hits,
    rotate: isArpRotate(value.rotate) ? value.rotate : defaults.rotate,
    sound: parseSound(value.sound),
    seed: parseSeed(value.seed),
  };
}

function parseLevels(value: unknown): Parts['levels'] {
  const fields = isRecord(value) ? value : {};
  const read = (stored: unknown, fallback: Level) => (isLevel(stored) ? stored : fallback);

  return {
    chords: read(fields.chords, DEFAULT_PARTS.levels.chords),
    arp: read(fields.arp, DEFAULT_PARTS.levels.arp),
  };
}

/** Reads the stored part settings field by field; anything invalid gets its default. */
export function parseParts(value: unknown): Parts {
  const fields = isRecord(value) ? value : {};

  return {
    chords: parseChords(fields.chords),
    arp: parseArp(fields.arp),
    levels: parseLevels(fields.levels),
  };
}
