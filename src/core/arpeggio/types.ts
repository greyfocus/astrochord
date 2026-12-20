import type { Duration, Step } from '$core/time';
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
export type ArpRate = '1/4' | '1/8' | '1/16';

export const ARP_RATES: readonly ArpRate[] = ['1/4', '1/8', '1/16'];

/** How many octaves the chord is repeated over. */
export type ArpOctaves = 1 | 2 | 3;

const MOST_OCTAVES = 3;

export const ARP_OCTAVES: readonly ArpOctaves[] = [1, 2, MOST_OCTAVES];

/** How much of the time between notes each note sounds. */
export type ArpGate = 'short' | 'normal' | 'long';

export const ARP_GATES: readonly ArpGate[] = ['short', 'normal', 'long'];

export interface ArpSettings {
  readonly mode: ArpMode;
  readonly rate: ArpRate;
  readonly octaves: ArpOctaves;
  readonly gate: ArpGate;
}

export const DEFAULT_ARP: ArpSettings = { mode: 'up', rate: '1/8', octaves: 1, gate: 'normal' };

/** One arpeggio note; the step is counted within the bar. */
export interface ArpNote {
  readonly step: Step;
  readonly length: Duration;
  readonly note: VoicedNote;
  readonly velocity: Velocity;
}
