/** No note is lost, gained or moved on its way to paper, whatever the loop plays. */
import { describe, expect, it } from 'vitest';

import { ARP_GATES, ARP_RATES, ARP_SEED, DEFAULT_ARP, arpCells } from '$core/arpeggio';
import type { ArpGate, ArpRate } from '$core/arpeggio';
import { arrangeProgression } from '$core/arrangement';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import { STRUMS } from '$core/rhythm';
import type { Strum } from '$core/rhythm';
import { noteName } from '$core/theory';
import { METERS, comparePlaces, position, stepOf, stepsPerBar } from '$core/time';
import { NO_SWING } from '$core/swing';
import type { Meter, Position } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { printLayout } from '.';
import { TRIADS, sound } from './print-fixtures';
import type { PrintLayout, PrintNote } from '.';

/** Nine bars, so three lines, with one chord held over each line's end. */
const DEGREES = [1, 6, 4, 2, 2, 5, 3, 1, 1];

const CHORDS = DEGREES.flatMap((degree) => TRIADS.filter((chord) => chord.degree === degree));

const VOICINGS = voiceProgression(CHORDS, {
  style: 'close',
  voiceLeading: true,
  range: sound.range,
});

interface Loop {
  readonly meter: Meter;
  readonly rate: ArpRate;
  readonly gate: ArpGate;
  readonly strum: Strum;
}

function arranged({ meter, rate, gate, strum }: Loop): Sequence {
  return arrangeProgression({
    chords: CHORDS,
    voicings: VOICINGS,
    meter,
    chordPart: { sound, pattern: 'tied', strum },
    arp: { sound, settings: { ...DEFAULT_ARP, rate, gate }, seed: ARP_SEED },
    bass: {
      sound,
      settings: DEFAULT_BASS,
      seed: BASS_SEED,
      key: { tonic: noteName('C'), scale: 'major' },
    },
  });
}

const same = (a: number, b: number): boolean => comparePlaces(position(a), position(b)) === 0;

/** The pieces of the part's notes on each line, to be taken off as their events claim them. */
function piecesOf(layout: PrintLayout, event: NoteEvent): PrintNote[][] {
  return layout.lines.map(
    (line) => line.rolls.find((roll) => roll.part === event.part)?.notes as PrintNote[],
  );
}

/** Takes the pieces that make up the event, from its start through each line's end it crosses. */
function take(pieces: PrintNote[][], event: NoteEvent, lineSteps: number): Position {
  let line = Math.floor(stepOf(event.start) / lineSteps);
  let from = Math.max(0, event.start - line * lineSteps);

  for (;;) {
    const notes = pieces[line] ?? [];
    const at = notes.findIndex((n) => n.pitch === event.pitch && same(n.from, from));
    const [piece] = at < 0 ? [] : notes.splice(at, 1);

    if (piece === undefined) throw new Error(`No piece of ${JSON.stringify(event)}`);

    const reached = position(line * lineSteps + piece.to);
    const goesOn = !same(reached, event.start + event.length) && same(piece.to, lineSteps);
    const cuts = { start: line > Math.floor(stepOf(event.start) / lineSteps), end: goesOn };

    expect({ start: piece.cutStart, end: piece.cutEnd }).toEqual(cuts);

    if (!goesOn) return reached;

    line += 1;
    from = 0;
  }
}

describe.each(METERS)('every note of a loop in %s is on paper', (meter) => {
  const loops = ARP_RATES.flatMap((rate) =>
    ARP_GATES.flatMap((gate) => STRUMS.map((strum) => ({ meter, rate, gate, strum }))),
  );

  it.each(loops)('at $rate, $gate, strum $strum', (loop) => {
    const sequence = arranged(loop);
    const steps = stepsPerBar(meter);
    const layout = printLayout(
      sequence,
      meter,
      {
        chords: steps,
        arp: arpCells(meter, loop.rate),
        bass: steps,
        drums: steps,
      },
      NO_SWING,
    );
    // A copy, as the pieces are taken off it.
    const pieces = structuredClone(layout);
    const lineSteps = layout.width;

    for (const event of sequence.events) {
      const end = take(piecesOf(pieces, event), event, lineSteps);

      expect(same(end, event.start + event.length)).toBe(true);
    }

    const left = pieces.lines.flatMap((line) => line.rolls.flatMap((roll) => roll.notes));

    expect(left).toEqual([]);
  });
});
