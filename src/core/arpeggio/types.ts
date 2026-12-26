import type { Duration, Position } from '$core/time';
import type { Velocity } from '$core/sound';
import type { VoicedNote } from '$core/voicing';

export type ArpMode =
  | 'up'
  | 'down'
  | 'up-down'
  | 'down-up'
  | 'up-down-ends'
  | 'converge'
  | 'diverge'
  | 'skip'
  | 'pairs'
  | 'stairs'
  | 'threes'
  | 'alberti'
  | 'pedal'
  | 'pinky'
  | 'random'
  | 'invent';

/** The modes in menu order. */
export const ARP_MODES: readonly ArpMode[] = [
  'up',
  'down',
  'up-down',
  'down-up',
  'up-down-ends',
  'converge',
  'diverge',
  'skip',
  'pairs',
  'stairs',
  'threes',
  'alberti',
  'pedal',
  'pinky',
  'random',
  'invent',
];

/** The modes whose notes come from the seed. */
export const SEEDED_ARP_MODES = ['random', 'invent'] as const;

export type SeededArpMode = (typeof SEEDED_ARP_MODES)[number];

/** Whether the mode draws its notes from the seed. */
export function isSeeded(mode: ArpMode): mode is SeededArpMode {
  return (SEEDED_ARP_MODES as readonly ArpMode[]).includes(mode);
}

/** The time between arpeggio notes, as a note value. */
export type ArpRate = '1/4' | '1/8' | '1/8T' | '1/16' | '1/16T' | '1/32';

/** The rates in menu order. */
export const ARP_RATES: readonly ArpRate[] = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'];

/** How many octaves the chord is repeated over. */
export type ArpOctaves = 1 | 2 | 3;

const MOST_OCTAVES = 3;

export const ARP_OCTAVES: readonly ArpOctaves[] = [1, 2, MOST_OCTAVES];

/** How much of the time between notes each note sounds. */
export type ArpGate = 'short' | 'normal' | 'long';

export const ARP_GATES: readonly ArpGate[] = ['short', 'normal', 'long'];

/** How many bars the pattern lasts before it starts again. */
export type ArpBars = 1 | 2 | 4;

const MOST_BARS = 4;

export const ARP_BARS: readonly ArpBars[] = [1, 2, MOST_BARS];

/** How many of the bar's steps play: all of them, or a number spread evenly over the bar. */
export type ArpHits = 'all' | number;

const MOST_HITS = 31;
const MOST_ROTATE = 31;

function isWholeNumberIn(value: unknown, least: number, most: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most;
}

export function isArpHits(value: unknown): value is ArpHits {
  return value === 'all' || isWholeNumberIn(value, 1, MOST_HITS);
}

export function isArpRotate(value: unknown): value is number {
  return isWholeNumberIn(value, 0, MOST_ROTATE);
}

export interface ArpSettings {
  readonly mode: ArpMode;
  readonly rate: ArpRate;
  readonly octaves: ArpOctaves;
  readonly gate: ArpGate;
  /** How many of the bar's steps play. */
  readonly hits: ArpHits;
  /** How many steps the pattern moves later. */
  readonly rotate: number;
  /** How many bars pass before Invent and the orders start again; Random ignores it. */
  readonly bars: ArpBars;
  /** Whether the orders lift their pattern over 2 and 4 bars, instead of carrying it on. */
  readonly lift: boolean;
}

export const DEFAULT_ARP: ArpSettings = {
  mode: 'up',
  rate: '1/8',
  octaves: 1,
  gate: 'normal',
  hits: 'all',
  rotate: 0,
  bars: 1,
  lift: true,
};

/** One arpeggio note; the start is counted within the bar. */
export interface ArpNote {
  readonly start: Position;
  readonly length: Duration;
  readonly note: VoicedNote;
  readonly velocity: Velocity;
}
