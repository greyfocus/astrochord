import type { EnvelopeField, NamedShape, Shape } from '$core/sound';
import { MS_PER_SECOND } from '$core/time';

export const SHAPE_LABEL = 'Shape';
export const SHAPE_HINT = 'Shape: how each note starts and fades. Drag the curve to make your own.';

/** On the curve, where the note is let go and starts to fade. */
export const NOTE_ENDS = 'note ends';

/** The group of Custom's four values. */
export const VALUES_LABEL = 'Values';

export const SHAPE_NAMES: Readonly<Record<NamedShape | 'custom', string>> = {
  natural: 'Natural',
  short: 'Short',
  soft: 'Soft',
  'long-tail': 'Long tail',
  custom: 'Custom',
};

export const shapeName = (shape: Shape): string =>
  SHAPE_NAMES[typeof shape === 'string' ? shape : 'custom'];

export const ENVELOPE_LABELS: Readonly<Record<EnvelopeField, string>> = {
  attack: 'Attack',
  decay: 'Decay',
  sustain: 'Sustain',
  release: 'Release',
};

export const ENVELOPE_HINTS: Readonly<Record<EnvelopeField, string>> = {
  attack: 'Attack: how fast the note starts.',
  decay: 'Decay: how fast it drops to the held level.',
  sustain: 'Sustain: how loud it stays while held.',
  release: 'Release: how long it rings after it ends.',
};

const PERCENT = 100;

/** Below this many milliseconds a step of the slider is less than one, so tenths show. */
const TENTHS_BELOW_MS = 10;

const ONE_DECIMAL = 1;

function timeText(value: number): string {
  const ms = value * MS_PER_SECOND;
  const tenths = ms.toFixed(ONE_DECIMAL);

  if (Number(tenths) < TENTHS_BELOW_MS) return `${tenths} ms`;

  const whole = Math.round(ms);

  return whole < MS_PER_SECOND ? `${String(whole)} ms` : `${value.toFixed(ONE_DECIMAL)} s`;
}

/** A value of an envelope as its slider says it, such as `5.0 ms`, `250 ms`, `1.2 s` or `35%`. */
export function envelopeValue(field: EnvelopeField, value: number): string {
  return field === 'sustain' ? `${String(Math.round(value * PERCENT))}%` : timeText(value);
}
