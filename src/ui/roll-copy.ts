/** The words of the large roll: its titles, its buttons and the list that stands for its drawing. */
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { Chord } from '$core/harmony';
import { notesInBar } from '$core/readout';
import type { NoteInBar } from '$core/readout';
import { displayName } from '$core/theory';
import {
  cellOf,
  cellsPerCount,
  comparePlaces,
  countAt,
  countLength,
  position,
  stepOf,
  stepsPerBar,
} from '$core/time';
import type { Duration, Meter, Position, StepCount } from '$core/time';

const ROLL_TITLES: Readonly<Record<Part, string>> = {
  chords: 'Chord notes',
  arp: 'Arp notes',
  bass: 'Bass notes',
};

export const rollTitle = (part: Part): string => ROLL_TITLES[part];

/** The accessible name of the notes' area, which scrolls. */
export const rollAreaLabel = (part: Part): string => `${ROLL_TITLES[part]}, drawn`;

export const CLOSE_ROLL_LABEL = 'Close notes';

/** The accessible name of the button that opens a part's roll. */
export const expandLabel = (part: Part): string => `Larger ${ROLL_TITLES[part].toLowerCase()}`;

/** A bar's number from its index, with its chord: `2 · Am`. */
export function barTitle(bar: number, chord: Chord | undefined): string {
  const number = String(bar + 1);

  return chord === undefined ? number : `${number} · ${displayName(chord.symbol)}`;
}

/** The fineness, in parts of a step, at which every named length is a whole number. */
const PARTS_PER_STEP = 24;

/** Lengths that are not a whole number of steps, or not a plural one, by their parts of a step. */
const NAMED_LENGTHS: Readonly<Record<number, string>> = {
  3: 'an eighth of a step',
  4: 'a sixth of a step',
  6: 'a quarter of a step',
  8: 'a third of a step',
  12: 'half a step',
  16: 'two thirds of a step',
  24: '1 step',
  32: 'one and a third steps',
};

/**
 * A note's length, in steps as the step grid counts them. Every length the parts play is a whole
 * number of these parts of a step but for rounding, which this takes away.
 */
export function lengthLabel(length: Duration): string {
  const parts = Math.round(length * PARTS_PER_STEP);

  return NAMED_LENGTHS[parts] ?? `${String(parts / PARTS_PER_STEP)} steps`;
}

/** A count as a DAW numbers it: `2.3`. */
export const countLabel = (bar: number, count: number): string => `${String(bar)}.${String(count)}`;

/** A count of cells divisible by this is of triplets. */
const TRIPLET = 3;

/**
 * A start as a DAW writes it: the sixteenth only when it is past the count's first. Between two
 * sixteenths it is one of the count's triplet notes, or half way, which has the sixteenth always.
 */
function startLabel(at: Position, meter: Meter, cells: StepCount): string {
  const within = stepOf(at);
  const { bar, count, sixteenth } = countAt(within, meter);
  const place = countLabel(bar, count);
  const exact = `${place}.${String(sixteenth)}`;

  if (comparePlaces(at, position(within)) === 0) return sixteenth === 1 ? place : exact;

  const perCount = cellsPerCount(cells, meter);

  if (perCount % TRIPLET !== 0) return `${exact} and a half`;

  const triplet = (cellOf(at, countLength(meter), perCount) % perCount) + 1;

  return `${place}, triplet ${String(triplet)} of ${String(perCount)}`;
}

/** Notes that share start and length, as one phrase; the events come in the order of the list. */
function phrases(events: readonly NoteEvent[], meter: Meter, cells: StepCount): readonly string[] {
  const together = new Map<string, NoteEvent[]>();

  for (const event of events) {
    const key = `${String(event.start)} ${String(event.length)}`;

    together.set(key, [...(together.get(key) ?? []), event]);
  }

  return [...together.values()].map((notes) => {
    const [first] = notes as [NoteEvent];
    const names = notes.map((note) => displayName(note.name)).join(' ');

    return `${names} at ${startLabel(first.start, meter, cells)}, ${lengthLabel(first.length)}`;
  });
}

/** A bar's notes as phrases: first those ringing into it, lowest first, then those struck. */
function barPhrases(
  notes: readonly NoteInBar[],
  meter: Meter,
  cells: StepCount,
): readonly string[] {
  const ringing = notes
    .filter(({ tied }) => tied)
    .sort((a, b) => a.event.pitch - b.event.pitch)
    .map(({ name }) => displayName(name));
  const struck = notes.filter(({ tied }) => !tied).map(({ event }) => event);

  return [
    ...(ringing.length === 0 ? [] : [`${ringing.join(' ')} still ringing`]),
    ...phrases(struck, meter, cells),
  ];
}

/**
 * One line per bar of a part's loop: `Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; …`; `cells` is how
 * many cells the part's views show a bar in.
 */
export function barTexts(
  sequence: Sequence,
  chords: readonly Chord[],
  meter: Meter,
  cells: StepCount,
): readonly string[] {
  const size = stepsPerBar(meter);

  return Array.from({ length: sequence.length / size }, (_, bar) => {
    const within = barPhrases(notesInBar(sequence.events, bar, size), meter, cells);
    const chord = chords[bar];
    const named = chord === undefined ? '' : `, ${displayName(chord.symbol)}`;
    const notes = within.length === 0 ? 'no notes' : within.join('; ');

    return `Bar ${String(bar + 1)}${named}: ${notes}`;
  });
}
