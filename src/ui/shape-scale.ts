/** Where each value of an envelope sits on its slider, which goes from 0 in whole steps. */
import { ENVELOPE_RANGES } from '$core/sound';
import type { EnvelopeField } from '$core/sound';

export const SLIDER_END = 100;

/**
 * The value at a place. A few milliseconds matter at one end of a time and tenths of a second at
 * the other, so each step makes it longer by the same part; sustain is even. It is not rounded:
 * neighbouring places at the fast end would give one value, and the arrow keys would stick.
 */
export function valueAt(field: EnvelopeField, place: number): number {
  const { low, high } = ENVELOPE_RANGES[field];

  // Exactly, which the power may miss by a rounding error.
  if (place === SLIDER_END) return high;

  const part = place / SLIDER_END;

  return field === 'sustain' ? low + (high - low) * part : low * (high / low) ** part;
}

/** How far along its slider a value is, from 0 to 1. */
export function shareOf(field: EnvelopeField, value: number): number {
  const { low, high } = ENVELOPE_RANGES[field];

  return field === 'sustain'
    ? (value - low) / (high - low)
    : Math.log(value / low) / Math.log(high / low);
}

/** The whole place nearest to a value. */
export function placeOf(field: EnvelopeField, value: number): number {
  return Math.round(shareOf(field, value) * SLIDER_END);
}
