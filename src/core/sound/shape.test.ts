import { describe, expect, it } from 'vitest';
import { seconds } from '$core/time';
import {
  DEFAULT_SHAPE,
  ENVELOPE_FIELDS,
  ENVELOPE_RANGES,
  NAMED_SHAPES,
  envelopeOf,
  isEnvelope,
  sameShape,
} from '.';
import type { Envelope } from '.';

const envelope = (attack: number, decay: number, sustain: number, release: number): Envelope => ({
  attack: seconds(attack),
  decay: seconds(decay),
  sustain,
  release: seconds(release),
});

const PAD = envelope(0.6, 0.4, 0.35, 1.5);
const PLUCK = envelope(0.002, 0.25, 0, 0.15);
const CUSTOM = envelope(0.03, 0.7, 0.8, 2.1);

function expectClose(actual: Envelope, expected: Envelope): void {
  for (const field of ENVELOPE_FIELDS) {
    expect(actual[field], field).toBeCloseTo(expected[field], 9);
  }
}

describe('envelopeOf', () => {
  it.each([
    ['natural', PAD, PAD],
    ['natural', PLUCK, PLUCK],
    ['short', PAD, envelope(0.005, 0.15, 0, 0.08)],
    ['short', PLUCK, envelope(0.002, 0.15, 0, 0.08)],
    ['soft', PAD, envelope(0.75, 0.4, 0.35, 2)],
    ['soft', PLUCK, envelope(0.152, 0.25, 0, 0.65)],
    ['long-tail', PAD, envelope(0.6, 1.2, 0.35, 3)],
    ['long-tail', PLUCK, envelope(0.002, 1.05, 0, 1.65)],
  ] as const)('%s adjusts the sound’s own envelope', (shape, own, expected) => {
    expectClose(envelopeOf(shape, own), expected);
  });

  it('keeps an envelope of the user’s own, whatever the sound', () => {
    expect(envelopeOf(CUSTOM, PAD)).toEqual(CUSTOM);
    expect(envelopeOf(CUSTOM, PLUCK)).toEqual(CUSTOM);
  });

  it.each(NAMED_SHAPES)('holds %s within the ranges for any sound', (shape) => {
    expect(isEnvelope(envelopeOf(shape, envelope(0, 0, 1, 2.5)))).toBe(true);
    expect(isEnvelope(envelopeOf(shape, envelope(5, 9, 1, 0)))).toBe(true);
  });

  it('starts as the sound was made', () => {
    expect(DEFAULT_SHAPE).toBe('natural');
  });
});

describe('isEnvelope', () => {
  it.each(ENVELOPE_FIELDS)('takes both ends of the range of %s and nothing past them', (field) => {
    const { low, high } = ENVELOPE_RANGES[field];

    expect(isEnvelope({ ...CUSTOM, [field]: low })).toBe(true);
    expect(isEnvelope({ ...CUSTOM, [field]: high })).toBe(true);
    expect(isEnvelope({ ...CUSTOM, [field]: low - 0.0001 })).toBe(false);
    expect(isEnvelope({ ...CUSTOM, [field]: high + 0.0001 })).toBe(false);
  });

  it.each([Number.NaN, '0.5', undefined, null])('refuses %s as a value', (value) => {
    expect(isEnvelope({ ...CUSTOM, release: value })).toBe(false);
  });

  it.each([null, undefined, 'soft', 3, [], {}])('refuses %s', (value) => {
    expect(isEnvelope(value)).toBe(false);
  });

  it('names the ranges', () => {
    expect(ENVELOPE_RANGES).toEqual({
      attack: { low: 0.001, high: 2 },
      decay: { low: 0.02, high: 3 },
      sustain: { low: 0, high: 1 },
      release: { low: 0.02, high: 3 },
    });
  });
});

describe('sameShape', () => {
  it('compares names, and envelopes by value', () => {
    expect(sameShape('soft', 'soft')).toBe(true);
    expect(sameShape('soft', 'short')).toBe(false);
    expect(sameShape(CUSTOM, { ...CUSTOM })).toBe(true);
    expect(sameShape(CUSTOM, { ...CUSTOM, sustain: 0.1 })).toBe(false);
    expect(sameShape(CUSTOM, 'natural')).toBe(false);
    expect(sameShape('natural', CUSTOM)).toBe(false);
  });
});
