import { expect, onTestFinished, test } from 'vitest';

import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi } from '$core/theory';
import { position, stepCount } from '$core/time';

import { RollMotion } from './roll-motion.svelte.js';

/** Two bars of triplets, rows of 10 pixels and a view of 200 by 200. */
const SIZES = {
  rows: { low: midi(36), high: midi(84) },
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
