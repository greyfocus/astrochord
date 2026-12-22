import type { HarmonicFunction } from '$core/harmony';

/** What each harmonic function means, as the legend and the chord card say it (ADR 0012). */
export const FUNCTION_TEXT: Readonly<Record<HarmonicFunction, string>> = {
  tonic: 'Tonic: home, stable and resolved.',
  subdominant: 'Subdominant: moving away from home.',
  dominant: 'Dominant: tension that wants to resolve home.',
};

/** Each function's bare name. */
export const FUNCTION_NAMES: Readonly<Record<HarmonicFunction, string>> = {
  tonic: 'Tonic',
  subdominant: 'Subdominant',
  dominant: 'Dominant',
};

export const FUNCTION_ORDER: readonly HarmonicFunction[] = ['tonic', 'subdominant', 'dominant'];
