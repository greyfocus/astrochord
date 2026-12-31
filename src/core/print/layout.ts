/** The loop as a page shows it: lines of bars, each part that plays with its own roll. */
import { PARTS } from '$core/arrangement';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { gridLine, keyNames, pacesOf, partSequence, rollRows } from '$core/readout';
import type { GridLine } from '$core/readout';
import type { StrumPace } from '$core/rhythm';
import type { Velocity } from '$core/sound';
import { swingOf, swung } from '$core/swing';
import type { Swing } from '$core/swing';
import type { Midi, PitchName } from '$core/theory';
import { comparePlaces, position, runsPast, stepCount, stepsPerBar } from '$core/time';
import type { Meter, Position, StepCount } from '$core/time';

export const BARS_PER_LINE = 4;

/** A note on a line, or the piece of it there; places are in steps from the line's start. */
export interface PrintNote {
  readonly pitch: Midi;
  readonly from: Position;
  readonly to: Position;
  /** How hard it is struck, which the drums' roll shows. */
  readonly velocity: Velocity;
  /** Whether it started on an earlier line, or goes on to a later one. */
  readonly cutStart: boolean;
  readonly cutEnd: boolean;
}

export interface PrintRoll {
  readonly part: Part;
  readonly notes: readonly PrintNote[];
  readonly grid: readonly { readonly at: Position; readonly line: GridLine }[];
}

export interface PrintLine {
  /** The bars on it, from 0. */
  readonly bars: readonly number[];
  readonly length: StepCount;
  readonly rolls: readonly PrintRoll[];
}

/** What a part's rolls share on every line. */
export interface PrintPart {
  /** From the top. */
  readonly rows: readonly Midi[];
  readonly names: ReadonlyMap<Midi, PitchName>;
  readonly paces: readonly StrumPace[];
  /** The swing its lines and notes have: Off for a part that it moves nothing of. */
  readonly swing: Swing;
}

export interface PrintLayout {
  /** The first line's length: the width every line is drawn against. */
  readonly width: StepCount;
  readonly parts: ReadonlyMap<Part, PrintPart>;
  readonly lines: readonly PrintLine[];
}

/** The notes that sound on the line from `start` to `end`, cut at both. */
function notesBetween(
  events: readonly NoteEvent[],
  start: Position,
  end: Position,
): readonly PrintNote[] {
  const on = events.filter((e) => runsPast(e, start) && comparePlaces(e.start, end) < 0);

  return on.map((event) => {
    const stop = position(event.start + event.length);
    const begun = comparePlaces(event.start, start);
    const ended = comparePlaces(stop, end);

    return {
      pitch: event.pitch,
      from: position(begun > 0 ? event.start - start : 0),
      to: position((ended < 0 ? stop : end) - start),
      velocity: event.velocity,
      cutStart: begun < 0,
      cutEnd: ended > 0,
    };
  });
}

/** A line before every cell, where its notes sound, and the bar line that ends the last bar. */
function gridOf(bars: number, cells: StepCount, meter: Meter, swing: Swing): PrintRoll['grid'] {
  return Array.from({ length: bars * cells + 1 }, (_, cell) => ({
    at: swung(position((cell * stepsPerBar(meter)) / cells), swing),
    line: gridLine(cell, cells, meter),
  }));
}

/** The parts that play, in their order, with what their rolls take from the whole loop. */
function partsOf(sequence: Sequence, meter: Meter, swing: Swing): ReadonlyMap<Part, PrintPart> {
  return new Map(
    PARTS.flatMap((part) => {
      const own = partSequence(sequence, part);
      const rows = rollRows(own, part);

      if (rows === null) return [];

      const shared = {
        rows,
        names: keyNames(own, meter),
        paces: pacesOf(own.events),
        swing: swingOf(own.events, swing),
      };

      return [[part, shared] as const];
    }),
  );
}

export function printLayout(
  sequence: Sequence,
  meter: Meter,
  cells: Readonly<Record<Part, StepCount>>,
  swing: Swing,
): PrintLayout {
  const size = stepsPerBar(meter);
  const count = sequence.length / size;
  const parts = partsOf(sequence, meter, swing);

  const lines = Array.from({ length: Math.ceil(count / BARS_PER_LINE) }, (_, line) => {
    const first = line * BARS_PER_LINE;
    const bars = Array.from(
      { length: Math.min(BARS_PER_LINE, count - first) },
      (__, i) => first + i,
    );
    const length = stepCount(bars.length * size);
    const start = position(first * size);
    const end = position(start + length);
    const rolls = [...parts].map(([part, shared]) => ({
      part,
      notes: notesBetween(partSequence(sequence, part).events, start, end),
      grid: gridOf(bars.length, cells[part], meter, shared.swing),
    }));

    return { bars, length, rolls };
  });

  return { width: stepCount(Math.min(count, BARS_PER_LINE) * size), parts, lines };
}
