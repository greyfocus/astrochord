/** What the page says of the drums, word for word as the drum spec has it. */
import { fittedHits } from '$core/arpeggio';
import { BEAT_GROUPS } from '$core/drums';
import type { BeatId, BentDrum, Drum, DrumBar, Strength } from '$core/drums';
import type { Meter, StepCount } from '$core/time';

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

export const BEAT_LABEL = 'Beat';

export const BEAT_LABELS: Readonly<Record<BeatId, string>> = {
  'four-on-the-floor': 'Four on the floor',
  'two-step': 'Two-step',
  dembow: 'Dembow',
  rock: 'Rock beat',
  'half-time': 'Half-time',
  funk: 'Funk',
  breakbeat: 'Breakbeat',
  shuffle: 'Shuffle',
  'boom-bap': 'Boom bap',
  sparse: 'Sparse',
  bossa: 'Bossa',
  'one-drop': 'One drop',
  'swing-ride': 'Swing ride',
  invent: 'Invent',
};

export const BEAT_GROUP_LABELS: Readonly<Record<keyof typeof BEAT_GROUPS, string>> = {
  club: 'Club',
  band: 'Band',
  'laid-back': 'Laid back',
};

/** What each beat is, said after its name. */
export const BEAT_HINTS: Readonly<Record<BeatId, string>> = {
  'four-on-the-floor': 'the kick on every beat, as in house and disco.',
  'two-step': 'skips the kick on some beats, as in UK garage.',
  dembow: 'a snare that pulls against a steady kick, as in reggaeton.',
  rock: 'a steady kick and snare under even hats. It fits nearly anything.',
  'half-time': 'one snare in the bar, so the loop feels slower and heavier.',
  funk: 'busy hats and a kick that dodges the beat.',
  breakbeat: 'a restless snare over a broken kick, as in drum and bass.',
  shuffle: 'long and short in turn, three to a beat, as in blues.',
  'boom-bap': 'a heavy kick and a sharp snare, as in nineties hip-hop.',
  sparse: 'few hits and a soft click, for slow loops.',
  bossa: 'a clicking rhythm over a kick that sways, as in bossa nova.',
  'one-drop': 'nothing on the first beat but hats, and the weight later, as in reggae.',
  'swing-ride': 'the jazz drummer’s cymbal, three to a beat, over a barely heard kick.',
  invent: 'makes up a beat of its own.',
};

const TRIPLET_BEATS: readonly BeatId[] = ['shuffle', 'swing-ride'];
const TRIPLETS_HINT = 'Triplet rates of the arpeggiator move with it.';

/** The line under the Beat menu. In 6/8 nothing is in triplets against the rest. */
export function beatHint(beat: BeatId, meter: Meter): string {
  const hint = `${BEAT_LABELS[beat]}: ${BEAT_HINTS[beat]}`;

  return TRIPLET_BEATS.includes(beat) && meter !== '6/8' ? `${hint} ${TRIPLETS_HINT}` : hint;
}

export const INVENT_ANOTHER_LABEL = 'Invent another';
export const ROLL_BEAT_LABEL = 'Roll a new beat';
export const ROLL_BEAT_HINT = 'Picks a different beat at random.';

export const AS_THE_BEAT_LABEL = 'As the beat';
export const NO_HITS_LABEL = 'None';
export const BEND_HITS_HINT =
  'Hits: spreads this many hits evenly over the bar, in place of the beat’s own.';
export const BEND_ROTATE_HINT = 'Rotate: moves them later by this many steps.';

/**
 * What More says is bent, ` · Kick 5 of 16`, from the list kept Kick first. A drum silenced
 * that the beat, `beat` as it is, does not use is not named.
 */
export function bentSummary(bent: readonly BentDrum[], beat: DrumBar): string {
  const named = bent.filter(({ drum, hits }) => hits > 0 || beat.rows[drum] !== undefined);
  const [first] = named;

  if (first === undefined) return '';

  if (named.length > 1) {
    return ` · ${named.map(({ drum }) => DRUM_NAMES[drum]).join(', ')} bent`;
  }

  return ` · ${DRUM_NAMES[first.drum]} ${bendText(first.hits, beat.cells)}`;
}

/** One drum's Hits, fitted to the bar's cells. */
function bendText(hits: number, cells: StepCount): string {
  return hits === 0 ? 'off' : `${String(fittedHits(hits, cells))} of ${String(cells)}`;
}
