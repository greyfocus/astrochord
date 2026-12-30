/** The filters of the RBJ audio cookbook, over one sample at a time. */

export type FilterType = 'lowpass' | 'highpass' | 'bandpass';

export interface FilterShape {
  /** The cutoff, or the middle of a band. */
  readonly hz: number;
  readonly q: number;
}

/** A cutoff is kept under this part of the sample rate, short of where the filter breaks down. */
const HIGHEST_CUTOFF = 0.45;

interface Coefficients {
  readonly b0: number;
  readonly b1: number;
  readonly b2: number;
  readonly a0: number;
  readonly a1: number;
  readonly a2: number;
}

function coefficients(type: FilterType, { hz, q }: FilterShape, sampleRate: number): Coefficients {
  const angle = (2 * Math.PI * Math.min(hz, sampleRate * HIGHEST_CUTOFF)) / sampleRate;
  const alpha = Math.sin(angle) / (2 * q);
  const cosine = Math.cos(angle);
  const poles = { a0: 1 + alpha, a1: -(2 * cosine), a2: 1 - alpha };

  if (type === 'lowpass') {
    return { b0: (1 - cosine) / 2, b1: 1 - cosine, b2: (1 - cosine) / 2, ...poles };
  }

  if (type === 'highpass') {
    return { b0: (1 + cosine) / 2, b1: -(1 + cosine), b2: (1 + cosine) / 2, ...poles };
  }

  return { b0: alpha, b1: 0, b2: -alpha, ...poles };
}

/** A filter that takes the samples one by one, in order. */
export function biquad(
  type: FilterType,
  shape: FilterShape,
  sampleRate: number,
): (sample: number) => number {
  const { b0, b1, b2, a0, a1, a2 } = coefficients(type, shape, sampleRate);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];

  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;

    [x2, x1, y2, y1] = [x1, x, y1, y];

    return y;
  };
}
