/** The words of the large roll: its titles, its buttons and the list that stands for its drawing. */
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import type { Chord } from '$core/harmony';
import { displayName } from '$core/theory';
import { countAt, stepOf, stepsPerBar } from '$core/time';
import type { Duration, Meter, Step } from '$core/time';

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

/** Lengths that are not a plural number of steps. */
const SHORT_LENGTHS: Readonly<Record<string, string>> = {
  '0.25': 'a quarter of a step',
  '0.5': 'half a step',
  '1': '1 step',
};

/** A note's length, in steps as the step grid counts them. */
export function lengthLabel(length: Duration): string {
  return SHORT_LENGTHS[String(length)] ?? `${String(length)} steps`;
}

/** A count as a DAW numbers it: `2.3`. */
export const countLabel = (bar: number, count: number): string => `${String(bar)}.${String(count)}`;

/** A start as a DAW writes it: the sixteenth only when it is past the count's first. */
function startLabel(at: Step, meter: Meter): string {
  const { bar, count, sixteenth } = countAt(at, meter);
  const place = countLabel(bar, count);

  return sixteenth === 1 ? place : `${place}.${String(sixteenth)}`;
}

/** Notes that share start and length, as one phrase; the events come in the order of the list. */
function phrases(events: readonly NoteEvent[], meter: Meter): readonly string[] {
  const together = new Map<string, NoteEvent[]>();

  for (const event of events) {
    const key = `${String(event.start)} ${String(event.length)}`;

    together.set(key, [...(together.get(key) ?? []), event]);
  }

  return [...together.values()].map((notes) => {
    const [first] = notes as [NoteEvent];
    const names = notes.map((note) => displayName(note.name)).join(' ');

    return `${names} at ${startLabel(stepOf(first.start), meter)}, ${lengthLabel(first.length)}`;
  });
}

/** One line per bar of a part's loop: `Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; …`. */
export function barTexts(
  sequence: Sequence,
  chords: readonly Chord[],
  meter: Meter,
): readonly string[] {
  const size = stepsPerBar(meter);

  return Array.from({ length: sequence.length / size }, (_, bar) => {
    const within = sequence.events.filter(
      (event) => Math.floor(stepOf(event.start) / size) === bar,
    );
    const chord = chords[bar];
    const named = chord === undefined ? '' : `, ${displayName(chord.symbol)}`;
    const notes = within.length === 0 ? 'no notes' : phrases(within, meter).join('; ');

    return `Bar ${String(bar + 1)}${named}: ${notes}`;
  });
}
