/** How each hit of each kit sounds (the drum part spec, section 7), as it was heard and chosen. */
import type { Drum } from '$core/drums';

import type { FilterShape } from './filters';

export type KitId = 'room-kit' | 'machine-kit' | 'dusty-kit';

/** A sine that falls in pitch, driven into itself, with a short click of noise. */
export interface KickShape {
  readonly lowHz: number;
  readonly fromHz: number;
  /** How fast the pitch falls, as the time constant of the fall. */
  readonly bend: number;
  /** How fast the body dies away. */
  readonly hold: number;
  readonly click: number;
  readonly drive: number;
}

/** A drum head's two tones under filtered noise. */
export interface SnareShape {
  readonly toneHz: number;
  readonly body: number;
  readonly rattle: number;
  readonly brightHz: number;
  /** The noise's share; the rest is the tones'. */
  readonly mix: number;
}

/** A hat or the ride: square waves out of tune with each other, mixed with noise. */
export interface CymbalShape {
  readonly baseHz: number;
  readonly cutoffHz: number;
  /** The squares' share; the rest is noise. */
  readonly metal: number;
  readonly decay: number;
}

export interface KitShape {
  /** A low-pass over every hit, or null for none. */
  readonly lid: FilterShape | null;
  readonly kick: KickShape;
  readonly snare: SnareShape;
  /** How fast the tail of the clap dies away. */
  readonly clap: number;
  /** How fast the rim's two tones die away. */
  readonly rim: number;
  readonly closed: CymbalShape;
  readonly open: CymbalShape;
  readonly ride: CymbalShape;
}

const HAT_BASE_HZ = 540;

/** Every kit's ride is one cymbal; only how long it rings differs. */
const RIDE = { baseHz: 415, cutoffHz: 5200, metal: 0.65 };

/** The two hats of a kit are one cymbal, closed or open. */
function hats({
  cutoffHz,
  metal,
  closed,
  open,
}: {
  cutoffHz: number;
  metal: number;
  closed: number;
  open: number;
}): Pick<KitShape, 'closed' | 'open'> {
  const hat = { baseHz: HAT_BASE_HZ, cutoffHz, metal };

  return { closed: { ...hat, decay: closed }, open: { ...hat, decay: open } };
}

export const KIT_SHAPES: Readonly<Record<KitId, KitShape>> = {
  'room-kit': {
    lid: null,
    kick: { lowHz: 58, fromHz: 150, bend: 0.022, hold: 0.13, click: 0.6, drive: 1.6 },
    snare: { toneHz: 190, body: 0.07, rattle: 0.085, brightHz: 5200, mix: 0.62 },
    clap: 0.09,
    rim: 0.018,
    ...hats({ cutoffHz: 7500, metal: 0.45, closed: 0.03, open: 0.2 }),
    ride: { ...RIDE, decay: 0.42 },
  },
  'machine-kit': {
    lid: null,
    kick: { lowHz: 47, fromHz: 210, bend: 0.03, hold: 0.22, click: 0.45, drive: 2.8 },
    snare: { toneHz: 175, body: 0.09, rattle: 0.12, brightHz: 6500, mix: 0.7 },
    clap: 0.12,
    rim: 0.012,
    ...hats({ cutoffHz: 8500, metal: 0.8, closed: 0.024, open: 0.17 }),
    ride: { ...RIDE, decay: 0.35 },
  },
  'dusty-kit': {
    lid: { hz: 5200, q: 0.7 },
    kick: { lowHz: 62, fromHz: 125, bend: 0.018, hold: 0.1, click: 0.35, drive: 3 },
    snare: { toneHz: 205, body: 0.055, rattle: 0.06, brightHz: 3400, mix: 0.55 },
    clap: 0.07,
    rim: 0.02,
    ...hats({ cutoffHz: 5200, metal: 0.3, closed: 0.028, open: 0.13 }),
    ride: { ...RIDE, decay: 0.28 },
  },
};

/** How long each hit's samples are, in seconds: long enough for it to die away. */
export const HIT_SECONDS: Readonly<Record<Drum, number>> = {
  kick: 1,
  rim: 0.6,
  snare: 0.6,
  clap: 0.6,
  closed: 0.6,
  open: 0.9,
  ride: 1.6,
};

/** The seed of each drum's noise, so that a hit is the same every time. */
export const NOISE_SEEDS: Readonly<Record<Drum, number>> = {
  kick: 131,
  rim: 100,
  snare: 162,
  clap: 130,
  closed: 193,
  open: 132,
  ride: 133,
};

/** The loudest sample of each hit, which sets the drums against each other. */
export const HIT_PEAKS: Readonly<Record<Drum, number>> = {
  kick: 0.95,
  rim: 0.42,
  snare: 0.62,
  clap: 0.5,
  closed: 0.2,
  open: 0.24,
  ride: 0.22,
};
