/** What the page says of the drums, word for word as the drum spec has it. */
import type { Drum, Strength } from '$core/drums';

export const DRUMS_NAME = 'Drums';

/** What heads their sound and their notes: `Drum sound`, `Drum notes`. */
export const DRUM_HEADING = 'Drum';

export const DRUMS_PURPOSE = 'Play a beat. Kick, snare and hats under the loop.';

export const DRUMS_OFF_NOTE = 'Off · tap to add drums';

export const NO_DRUM_NOTE = 'No drum plays.';

export const DRUM_NAMES: Readonly<Record<Drum, string>> = {
  kick: 'Kick',
  rim: 'Rim',
  snare: 'Snare',
  clap: 'Clap',
  closed: 'Closed hat',
  open: 'Open hat',
  ride: 'Ride',
};

/** A hit of one drum, by the step or cell it starts on, counted from 1. */
export interface SpokenHit {
  readonly at: number;
  readonly strength: Strength;
}

/** A drum's line for who cannot see the grid: `Kick, C1: 1 loud, 8, 11`. */
export function drumLine(drum: Drum, key: string, hits: readonly SpokenHit[]): string {
  const said = hits.map(({ at, strength }) =>
    strength === 'normal' ? String(at) : `${String(at)} ${strength}`,
  );

  return `${DRUM_NAMES[drum]}, ${key}: ${said.join(', ')}`;
}
