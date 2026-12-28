/** How a note starts and fades, and the shapes a part can give its sound (ADR 0032). */
import { seconds } from '$core/time';
import type { Seconds } from '$core/time';

/** How loud a note is over its life. */
export interface Envelope {
  readonly attack: Seconds;
  readonly decay: Seconds;
  /** The held level, from 0 to 1 of the peak. */
  readonly sustain: number;
  readonly release: Seconds;
}

export const NAMED_SHAPES = ['natural', 'short', 'soft', 'long-tail'] as const;

export type NamedShape = (typeof NAMED_SHAPES)[number];

/** A named shape, which adjusts the sound's own envelope, or an envelope of the user's own. */
export type Shape = NamedShape | Envelope;

export const DEFAULT_SHAPE: NamedShape = 'natural';

export const ENVELOPE_FIELDS = ['attack', 'decay', 'sustain', 'release'] as const;

export type EnvelopeField = (typeof ENVELOPE_FIELDS)[number];

interface Range {
  readonly low: number;
  readonly high: number;
}

/** What each value of an envelope may be; the times are in seconds. */
export const ENVELOPE_RANGES: Readonly<Record<EnvelopeField, Range>> = {
  attack: { low: 0.001, high: 2 },
  decay: { low: 0.02, high: 3 },
  sustain: { low: 0, high: 1 },
  release: { low: 0.02, high: 3 },
};

/** Short: none of the sound's own times is longer than these, and nothing is held. */
const SHORT_MOST = { attack: 0.005, decay: 0.15, release: 0.08 };

/** Soft: added to the sound's own times, so that it differs from every sound as it was made. */
const SOFT_MORE = { attack: 0.15, release: 0.5 };

const LONG_TAIL_MORE = { decay: 0.8, release: 1.5 };

type Numbers = Readonly<Record<EnvelopeField, number>>;

const ADJUST: Readonly<Record<NamedShape, (own: Envelope) => Numbers>> = {
  natural: (own) => own,
  short: (own) => ({
    attack: Math.min(own.attack, SHORT_MOST.attack),
    decay: Math.min(own.decay, SHORT_MOST.decay),
    sustain: 0,
    release: Math.min(own.release, SHORT_MOST.release),
  }),
  soft: (own) => ({
    ...own,
    attack: own.attack + SOFT_MORE.attack,
    release: own.release + SOFT_MORE.release,
  }),
  'long-tail': (own) => ({
    ...own,
    decay: own.decay + LONG_TAIL_MORE.decay,
    release: own.release + LONG_TAIL_MORE.release,
  }),
};

function inRange(field: EnvelopeField, value: unknown): boolean {
  const { low, high } = ENVELOPE_RANGES[field];

  return typeof value === 'number' && value >= low && value <= high;
}

/** Whether a value read from outside is an envelope whose every value is in range. */
export function isEnvelope(value: unknown): value is Envelope {
  if (typeof value !== 'object' || value === null) return false;

  const fields = value as Partial<Record<EnvelopeField, unknown>>;

  return ENVELOPE_FIELDS.every((field) => inRange(field, fields[field]));
}

function held(field: EnvelopeField, value: number): number {
  const { low, high } = ENVELOPE_RANGES[field];

  return Math.min(high, Math.max(low, value));
}

/** The envelope of a sound played in a shape, held within the ranges, whatever the sound's own. */
export function envelopeOf(shape: Shape, own: Envelope): Envelope {
  const { attack, decay, sustain, release } =
    typeof shape === 'string' ? ADJUST[shape](own) : shape;

  return {
    attack: seconds(held('attack', attack)),
    decay: seconds(held('decay', decay)),
    sustain: held('sustain', sustain),
    release: seconds(held('release', release)),
  };
}

/** Whether two shapes are the same name, or envelopes with the same values. */
export function sameShape(a: Shape, b: Shape): boolean {
  if (typeof a === 'string' || typeof b === 'string') return a === b;

  return ENVELOPE_FIELDS.every((field) => a[field] === b[field]);
}
