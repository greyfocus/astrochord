import { resolveChords } from '$core/harmony';
import type { Preset, PresetStyle } from '$core/presets';
import { displayName, tonicOf } from '$core/theory';
import type { PitchClass, ScaleName } from '$core/theory';

import { SCALE_LABELS } from './scale-copy.js';

export const PRESETS_HINT =
  'Loading a preset replaces your progression and sets its scale. The home note stays.';

export const STYLE_LABELS: Readonly<Record<PresetStyle, string>> = {
  pop: 'Pop',
  rock: 'Rock',
  jazz: 'Jazz',
  soul: 'Soul/R&B',
  lofi: 'Lo-fi',
  edm: 'EDM',
};

/** The button that opens the presets. */
export const PRESETS_LABEL = 'Presets';

/** The button that draws new chords. */
export const ROLL_PROGRESSION_LABEL = 'Roll chords';

export const UNDO_TEXT = 'Undo';

/** The name of the button that takes back the last change that replaced or cleared something. */
export const UNDO_LABEL = 'Undo: bring back what was replaced or cleared';

export const ROLL_PROGRESSION_HINT =
  'Roll chords: four chords that lead into each other and back home, at random. ' +
  'The rest stays as it is.';

/** A preset's chords in its own scale on this home note, then that scale when not the current one. */
export function presetChords(preset: Preset, tonic: PitchClass, current: ScaleName): string {
  const key = { tonic: tonicOf(tonic, preset.scale), scale: preset.scale };
  const chords = resolveChords(key, preset.chords)
    .map(({ symbol }) => displayName(symbol))
    .join(' · ');

  return preset.scale === current ? chords : `${chords} · ${SCALE_LABELS[preset.scale]}`;
}

/** Said on the stage after a preset loads, before its Undo. */
export const loadedPreset = (name: string): string => `Loaded "${name}".`;

/** The line that heads the explanation when the progression is a preset. */
export function presetLine(preset: Preset): string {
  return `${STYLE_LABELS[preset.style]} · ${preset.name}: ${preset.note}`;
}
