import { expect, onTestFinished, test } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi } from '$core/theory';
import { position, stepCount } from '$core/time';

import { semitones } from './roll-fixtures';
import { RollMotion } from './roll-motion.svelte.js';

/** Two bars of triplets, rows of 10 pixels and a view of 200 by 200. */
const SIZES = {
  rows: semitones(36, 84),
  barSteps: stepCount(16),
  viewWidth: 200,
  viewHeight: 200,
  keysWidth: 0,
  rulerHeight: 0,
  stepWidth: 20,
  rowHeight: 10,
};

function scrollerOf(width: number, height: number): HTMLElement {
  const scroller = document.body.appendChild(document.createElement('div'));
  const drawing = scroller.appendChild(document.createElement('div'));

  scroller.style.cssText = `overflow:hidden;width:200px;height:200px;scroll-padding:0`;
  drawing.style.cssText = `width:${String(width)}px;height:${String(height)}px`;
  onTestFinished(() => {
    scroller.remove();
  });

  return scroller;
}

test('a note between steps is of the bar it starts in', () => {
  // The last of bar 1, then two of bar 2, the first a rounding error short of the bar line.
  const notes = [
    { start: 47 / 3, pitch: 36 },
    { start: 16 - 1e-9, pitch: 60 },
    { start: 52 / 3, pitch: 72 },
  ];
  const events = notes.map(({ start, pitch }) => ({
    start: position(start),
    pitch: midi(pitch),
  }));
  const sequence: Sequence = { length: stepCount(32), events: events as unknown as NoteEvent[] };
  const scroller = scrollerOf(32 * SIZES.stepWidth, 490);
  const roll = new RollMotion(
    () => ({ ...SIZES, scroller, sequence }),
    () => null,
    1,
  );

  roll.changed();

  // Just down to the lower note of bar 2: row 24 ends at 250.
  expect(scroller.scrollTop).toBe(50);
});

test('finds a note’s row by its place in the list, whatever keys the list holds', () => {
  // As a drum roll's rows stand: by drum, not by pitch. The note's row is the second, at 10.
  const rows = [midi(37), midi(38), midi(36)];
  const events = [{ start: position(0), pitch: midi(38) }] as unknown as NoteEvent[];
  const sequence: Sequence = { length: stepCount(16), events };
  const scroller = scrollerOf(16 * SIZES.stepWidth, 490);
  const view = { ...SIZES, rows, scroller, sequence, viewHeight: 10 };

  scroller.style.height = '10px';
  new RollMotion(
    () => view,
    () => null,
    0,
  ).changed();

  expect(scroller.scrollTop).toBe(10);
});
