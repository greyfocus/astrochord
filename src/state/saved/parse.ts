import { normaliseRef } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import { SWINGS } from '$core/swing';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES } from '$core/theory';
import type { Degree, ScaleName } from '$core/theory';
import { bpm, FASTEST_TEMPO, METERS, SLOWEST_TEMPO, TEMPO_STEP, type Bpm } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { MAX_CHORDS } from '$state/progression';
import type { Progression } from '$state/progression';
import { DEFAULT_SETTINGS } from '$state/settings';
import type { Settings } from '$state/settings';

import { isRecord, oneOf } from './fields';
import type { Fields } from './fields';
import { parseParts } from './parse-parts';

/** Everything that is kept between visits. */
export interface SavedState {
  readonly settings: Settings;
  readonly progression: Progression;
  readonly parts: Parts;
  /** Whether the keyboard row under the progression is shown. */
  readonly keyboardOpen: boolean;
}

export const STORAGE_KEY = 'astrochord';

export const SAVE_VERSION = 1;

export const DEFAULT_STATE: SavedState = {
  settings: DEFAULT_SETTINGS,
  progression: [],
  parts: DEFAULT_PARTS,
  keyboardOpen: false,
};

const DEGREES: Readonly<Record<Degree, true>> = {
  1: true,
  2: true,
  3: true,
  4: true,
  5: true,
  6: true,
  7: true,
};

function isTempo(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    value >= SLOWEST_TEMPO &&
    value <= FASTEST_TEMPO &&
    Number.isInteger((value - SLOWEST_TEMPO) / TEMPO_STEP)
  );
}

function parseTempo(value: unknown): Bpm {
  return isTempo(value) ? bpm(value) : DEFAULT_SETTINGS.tempo;
}

function isDegree(value: unknown): value is Degree {
  return typeof value === 'number' && Object.hasOwn(DEGREES, value);
}

function parseRef(item: unknown, scale: ScaleName): ChordRef | null {
  if (!isRecord(item)) return null;

  const { degree, borrowed, seventh } = item;

  if (typeof borrowed !== 'boolean' || typeof seventh !== 'boolean') return null;

  if (!isDegree(degree)) return null;

  return normaliseRef(scale, { degree, borrowed, seventh });
}

function parseProgression(value: unknown, scale: ScaleName): Progression {
  if (!Array.isArray(value)) return [];

  const refs = (value as unknown[]).map((item) => parseRef(item, scale));

  return refs.filter((ref): ref is ChordRef => ref !== null).slice(0, MAX_CHORDS);
}

function parseSettings(json: Fields): Settings {
  return {
    tonic: oneOf(PITCH_CLASSES, json.tonic, DEFAULT_SETTINGS.tonic),
    scale: oneOf(SCALE_NAMES, json.scale, DEFAULT_SETTINGS.scale),
    meter: oneOf(METERS, json.meter, DEFAULT_SETTINGS.meter),
    tempo: parseTempo(json.tempo),
    chordKind: oneOf(CHORD_KINDS, json.chordKind, DEFAULT_SETTINGS.chordKind),
    swing: oneOf(SWINGS, json.swing, DEFAULT_SETTINGS.swing),
  };
}

/** Reads a stored record field by field, keeping what is valid; never throws. */
export function parseState(json: unknown): SavedState {
  if (!isRecord(json) || json.version !== SAVE_VERSION) return DEFAULT_STATE;

  const settings = parseSettings(json);

  return {
    settings,
    progression: parseProgression(json.progression, settings.scale),
    parts: parseParts(json.parts),
    keyboardOpen: json.keyboardOpen === true,
  };
}
