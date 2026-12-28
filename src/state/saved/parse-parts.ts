import {
  ARP_BARS,
  ARP_GATES,
  ARP_MODES,
  ARP_OCTAVES,
  ARP_RATES,
  isArpHits,
  isArpRotate,
} from '$core/arpeggio';
import { BASS_PATTERNS, BASS_RHYTHMS } from '$core/bass';
import { isSeed } from '$core/random';
import { PATTERN_IDS, STRUMS } from '$core/rhythm';
import { NAMED_SHAPES, isEnvelope, isLevel, soundId } from '$core/sound';
import type { Level, Shape, SoundId } from '$core/sound';
import { VOICING_STYLES } from '$core/voicing';
import { DEFAULT_PARTS } from '$state/parts';
import type { ArpPartSettings, BassPartSettings, ChordPartSettings, Parts } from '$state/parts';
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

function parseSeed(value: unknown, fallback: number): number {
  return isSeed(value) ? value : fallback;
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
    strum: oneOf(STRUMS, value.strum, defaults.strum),
    sound: parseSound(value.sound),
    seed: parseSeed(value.seed, defaults.seed),
  };
}

function parseArp(value: unknown): ArpPartSettings {
  const defaults = DEFAULT_PARTS.arp;

  if (!isRecord(value)) return defaults;

  const bars = oneOf(ARP_BARS, value.bars, defaults.bars);

  return {
    on: typeof value.on === 'boolean' ? value.on : defaults.on,
    mode: oneOf(ARP_MODES, value.mode, defaults.mode),
    rate: oneOf(ARP_RATES, value.rate, defaults.rate),
    octaves: oneOf(ARP_OCTAVES, value.octaves, defaults.octaves),
    gate: oneOf(ARP_GATES, value.gate, defaults.gate),
    hits: isArpHits(value.hits) ? value.hits : defaults.hits,
    rotate: isArpRotate(value.rotate) ? value.rotate : defaults.rotate,
    bars,
    // A longer arpeggio saved before Lift keeps its sound.
    lift: typeof value.lift === 'boolean' ? value.lift : bars === 1,
    sound: parseSound(value.sound),
    seed: parseSeed(value.seed, defaults.seed),
  };
}

function parseBass(value: unknown): BassPartSettings {
  const defaults = DEFAULT_PARTS.bass;

  if (!isRecord(value)) return defaults;

  return {
    on: typeof value.on === 'boolean' ? value.on : defaults.on,
    pattern: oneOf(BASS_PATTERNS, value.pattern, defaults.pattern),
    rhythm: oneOf(BASS_RHYTHMS, value.rhythm, defaults.rhythm),
    outsideNotes:
      typeof value.outsideNotes === 'boolean' ? value.outsideNotes : defaults.outsideNotes,
    sound: parseSound(value.sound),
    seed: parseSeed(value.seed, defaults.seed),
  };
}

function parseLevels(value: unknown): Parts['levels'] {
  const fields = isRecord(value) ? value : {};
  const read = (stored: unknown, fallback: Level) => (isLevel(stored) ? stored : fallback);

  return {
    chords: read(fields.chords, DEFAULT_PARTS.levels.chords),
    arp: read(fields.arp, DEFAULT_PARTS.levels.arp),
    bass: read(fields.bass, DEFAULT_PARTS.levels.bass),
  };
}

/** One of the names, or an envelope in range, of which only the four values are kept. */
function parseShape(value: unknown, fallback: Shape): Shape {
  if (!isEnvelope(value)) return NAMED_SHAPES.find((name) => name === value) ?? fallback;

  const { attack, decay, sustain, release } = value;

  return { attack, decay, sustain, release };
}

function parseShapes(value: unknown): Parts['shapes'] {
  const fields = isRecord(value) ? value : {};

  return {
    chords: parseShape(fields.chords, DEFAULT_PARTS.shapes.chords),
    arp: parseShape(fields.arp, DEFAULT_PARTS.shapes.arp),
    bass: parseShape(fields.bass, DEFAULT_PARTS.shapes.bass),
  };
}

/** Reads the stored part settings field by field; anything invalid gets its default. */
export function parseParts(value: unknown): Parts {
  const fields = isRecord(value) ? value : {};

  return {
    chords: parseChords(fields.chords),
    arp: parseArp(fields.arp),
    bass: parseBass(fields.bass),
    levels: parseLevels(fields.levels),
    shapes: parseShapes(fields.shapes),
  };
}
