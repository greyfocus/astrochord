import { ARP_SEED, SEEDED_ARP_MODES, fittedRotate, isSeeded } from '$core/arpeggio';
import type { ArpBars, ArpGate, ArpMode, SeededArpMode } from '$core/arpeggio';
import type { Part } from '$core/arrangement';
import type { Level } from '$core/sound';
import type { StepCount } from '$core/time';
import type { VoicingStyle } from '$core/voicing';
import type { ArpPartSettings } from '$state/parts';

import { DRUMS_NAME, DRUMS_OFF_NOTE, DRUMS_PURPOSE, DRUM_HEADING } from './drum-copy.js';

import type { PartSide } from './reveal.svelte.js';

/** How each part is named on its lane. */
export const LANE_NAMES: Readonly<Record<Part, string>> = {
  chords: 'Chords',
  arp: 'Arp',
  bass: 'Bass',
  drums: DRUMS_NAME,
};

/** The names of the lanes' dots, which differ from the switches in the notes, on screen beside them. */
export const LANE_SWITCH_LABELS: Readonly<Record<Part, string>> = {
  chords: 'Chords lane',
  arp: 'Arp lane',
  bass: 'Bass lane',
  drums: `${DRUMS_NAME} lane`,
};

const DETAIL_NAMES: Readonly<Record<Part, string>> = {
  ...LANE_NAMES,
  chords: 'Chord',
  drums: DRUM_HEADING,
};

/** The heading of a part's sound or notes: `Arp sound`. */
export const partTitle = (part: Part, side: PartSide): string => `${DETAIL_NAMES[part]} ${side}`;

/** The name of a lane's sound button: `Arp sound: Pluck, Long tail`, or for drums, which have no
 * shape, `Drum sound: Room kit`. */
export const soundButtonLabel = (part: Part, sound: string, shape: string | null): string => {
  const label = `${partTitle(part, 'sound')}: ${sound}`;

  return shape === null ? label : `${label}, ${shape}`;
};

/** Beside the heading of an off part's sound. */
export const TURN_ON_LABEL = 'Turn on';

export const PART_PURPOSES: Readonly<Record<Part, string>> = {
  chords: 'The chords themselves, struck in a rhythm.',
  arp: "Play an arpeggio. The chord's notes one at a time, in a pattern.",
  bass: 'Play a bass line. The left hand: low notes under the chords.',
  drums: DRUMS_PURPOSE,
};

export const OFF_LANE_NOTES: Readonly<Record<Part, string>> = {
  chords: 'Off · tap to add the chords',
  arp: 'Off · tap to add an arpeggio',
  bass: 'Off · tap to add a bass line',
  drums: DRUMS_OFF_NOTE,
};

export const LEVEL_LABEL = 'Level';
export const LEVEL_HINT = 'Level: how loud this part is against the others.';

/** A level as its slider says it, such as `80%`. */
export const percentLabel = (level: Level): string => `${String(level)}%`;

/** The row of parts over the full-screen notes. */
export const PARTS_LABEL = 'Parts';

/** A part in that row, saying whether it plays. */
export const partRowLabel = (part: Part, on: boolean): string =>
  `${LANE_NAMES[part]} · ${on ? 'on' : 'off'}`;

export const ORDER_LABEL = 'Order';

export const MORE_ORDERS_LABEL = 'More ▾';

/** The accessible name of that menu, which says what there is more of. */
export const MORE_ORDERS_NAME = 'More orders';

export const MORE_LABEL = 'More';

export const VOICING_LABELS: Readonly<Record<VoicingStyle, string>> = {
  close: 'Close',
  open: 'Open',
  spread: 'Spread',
};

export const VOICING_HINT =
  "Close keeps the notes within an octave; open spreads them wider; spread puts the root low on its own, like a pianist's left hand.";

export const VOICE_LEADING_HINT =
  'Voice leading: each chord takes the shape nearest the one before, so the notes move as little as possible.';

export const ARP_MODE_LABELS: Readonly<Record<ArpMode, string>> = {
  up: 'Up',
  down: 'Down',
  'up-down': 'Up and down',
  'down-up': 'Down and up',
  'up-down-ends': 'Up and down, ends twice',
  converge: 'Converge',
  diverge: 'Diverge',
  skip: 'Skip',
  pairs: 'Pairs',
  stairs: 'Stairs',
  threes: 'Threes',
  alberti: 'Alberti',
  pedal: 'Pedal',
  pinky: 'Pinky',
  random: 'Random',
  invent: 'Invent',
};

/** The option groups of the arpeggiator's other orders, in menu order. */
export const ARP_MODE_GROUPS: readonly {
  readonly label: string;
  readonly modes: readonly ArpMode[];
}[] = [
  { label: 'Basic', modes: ['up', 'down', 'up-down', 'down-up', 'up-down-ends'] },
  { label: 'Shapes', modes: ['converge', 'diverge', 'skip', 'pairs', 'stairs', 'threes'] },
  { label: 'Classic figures', modes: ['alberti', 'pedal', 'pinky'] },
  { label: 'Generated', modes: SEEDED_ARP_MODES },
];

const ARP_ORDER_HINTS: Readonly<Record<Exclude<ArpMode, 'invent'>, string>> = {
  up: 'From the lowest note to the highest, then again.',
  down: 'From the highest note to the lowest, then again.',
  'up-down': 'Up to the highest note, then back down, without playing the ends twice.',
  'down-up': 'Down, then back up, without playing the ends twice.',
  'up-down-ends': 'Up, then down, playing the top and bottom notes twice.',
  converge: 'From the outside notes inwards: lowest, highest, then the next pair.',
  diverge: 'From the middle notes outwards.',
  skip: 'Every other note, stepping up.',
  pairs: 'Up two notes at a time, each pair overlapping the last.',
  stairs: 'Up three notes at a time, each group starting one note higher.',
  threes: 'Groups of 3, 3 and 2 notes from the bottom, so it pushes across the beat.',
  alberti: 'Low, high, middle, high: a classic piano accompaniment.',
  pedal: 'The root between each of the other notes.',
  pinky: 'The top note between each of the other notes, rising.',
  random: "The chord's notes in a shuffled order that repeats every loop.",
};

/** How often a riff of this many bars comes round. */
const every = (bars: ArpBars): string => (bars === 1 ? 'every bar' : `every ${String(bars)} bars`);

export function arpModeHint(mode: ArpMode, bars: ArpBars): string {
  return mode === 'invent'
    ? `Makes up a short riff from the chord's notes that repeats ${every(bars)}.`
    : ARP_ORDER_HINTS[mode];
}

export const LENGTH_LABEL = 'Length';

export const ARP_BARS_LABELS: Readonly<Record<ArpBars, string>> = {
  1: '1 bar',
  2: '2 bars',
  4: '4 bars',
};

export function arpBarsHint(mode: ArpMode): string {
  return mode === 'invent'
    ? 'Length: how long the riff is before it repeats. Longer riffs bring the idea back with a new ending.'
    : 'Length: how many bars go by before the pattern starts again.';
}

/** The switch that lifts an order's pattern over a longer arpeggio. */
export const LIFT_LABEL = 'Lift';

export const LIFT_HINT =
  "Lift: moves the pattern up the chord's notes for half a bar at a time, so each bar has its own shape. Off, the pattern carries on over the bar line.";

export const ARP_GATE_LABELS: Readonly<Record<ArpGate, string>> = {
  short: 'Short',
  normal: 'Normal',
  long: 'Long',
};

export const ARP_RATE_HINT =
  'Rate: how often a new note starts. T means triplet: three notes in the time of two.';
export const ARP_OCTAVES_HINT = 'Octaves: how many octaves the pattern covers.';
export const ARP_GATE_HINT = 'Gate: how long each note is held before the next one.';

/** The note shown when a part's saved sound is not in the catalogue. */
export function soundNotice(replacement: string): string {
  return `${replacement} is playing instead.`;
}

/** The button that draws new random notes or a new riff. */
export const ROLL_ARP_LABEL = 'Roll again';

export function rollArpHint(mode: SeededArpMode, bars: ArpBars): string {
  return mode === 'random'
    ? 'Shuffles the random notes again; they then repeat every loop.'
    : `Invents a new riff; it then repeats ${every(bars)}.`;
}

export const SEED_LABEL = 'Seed';

export const SEED_HINT =
  'The same seed always plays the same notes. Note it down to get them back.';

export const SEED_ERROR = 'Type a whole number from 0 to 4,294,967,295.';

export const HITS_LABEL = 'Hits';
export const ROTATE_LABEL = 'Rotate';
export const RHYTHM_HEADING = 'Rhythm (Euclidean)';
export const HITS_HINT =
  "Plays only some of the bar's steps, spread as evenly as possible. This is called a Euclidean rhythm, and it finds many traditional rhythms from Cuba, Brazil and West Africa.";
export const ROTATE_HINT = 'Starts the pattern this many steps later.';
export const PATTERN_PLAYS = '●';
export const PATTERN_SILENT = '·';

/** The steps that play, counted from 1, as a sentence: `Plays steps 1, 4 and 7 of 8`. */
export function patternLabel(played: readonly number[], steps: number): string {
  const numbers = played.map((at) => String(at + 1));
  const last = numbers.at(-1) ?? '';
  const list = numbers.length > 1 ? `${numbers.slice(0, -1).join(', ')} and ${last}` : last;

  return `Plays step${numbers.length > 1 ? 's' : ''} ${list} of ${String(steps)}`;
}

/** How a number of hits out of the bar's steps reads, as in `3 of 8`. */
export function hitsLabel(k: number, n: number): string {
  return `${String(k)} of ${String(n)}`;
}

const NAMED_RHYTHMS: readonly { hits: number; steps: number; hint: string }[] = [
  {
    hits: 3,
    steps: 8,
    hint: 'The tresillo, a Cuban rhythm heard in pop, reggaeton and much more.',
  },
  { hits: 5, steps: 8, hint: 'The cinquillo, a Cuban rhythm.' },
  { hits: 7, steps: 12, hint: 'The West African bell pattern.' },
];

/** The hint for a well-known Euclidean rhythm, if `k` hits in `n` steps is one. */
export function namedRhythm(k: number, n: number): string | undefined {
  return NAMED_RHYTHMS.find((rhythm) => rhythm.hits === k && rhythm.steps === n)?.hint;
}

/** How a More row names a seed that is not the usual one. */
export function seedSummary(seed: number, usual: number): string | null {
  return seed === usual ? null : `seed ${String(seed)}`;
}

/** What a More row says after its name: each change given, in turn. */
export function summaryOf(changes: readonly (string | null)[]): string {
  return changes
    .filter((change) => change !== null)
    .map((change) => ` · ${change}`)
    .join('');
}

/** What the arpeggiator's More row says after its name: each setting inside not at its default. */
export function moreSummary(settings: ArpPartSettings, steps: StepCount, fitted: number): string {
  const thinned = fitted < steps;
  const rotate = fittedRotate(settings.rotate, steps);

  return summaryOf([
    thinned ? `${hitsLabel(fitted, steps)} rhythm` : null,
    thinned && rotate !== 0 ? `rotated ${String(rotate)}` : null,
    isSeeded(settings.mode) ? seedSummary(settings.seed, ARP_SEED) : null,
  ]);
}
