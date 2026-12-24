/** What a new height, or a new size in the frame of a new bar, does to the large roll. */
import { expect, test } from 'vitest';

import {
  FAR_APART,
  PHONE,
  SHORT,
  TALL,
  THREE_OCTAVES,
  WIDE,
  frames,
  openRoll,
  wait,
} from './roll-moves-fixtures';
import { SETTLE_MS } from './row-hold.js';

/** A height that a status in the play bar takes from the notes. */
const LOWER = { ...SHORT, height: SHORT.height - 30 };

/** Wide, and too low for the rows of the far apart notes. */
const LOW_WIDE = { ...TALL, height: 300 };

/** A place the user scrolled to, away from the shown bar's lowest note. */
const OWN_PLACE = 60;

test('a new height leaves the user’s own vertical place', async () => {
  const roll = await openRoll({ parts: THREE_OCTAVES, ...SHORT });

  await roll.scrollTo({ top: OWN_PLACE });
  await roll.setHeight(LOWER);

  expect(roll.scroller.scrollTop).toBe(OWN_PLACE);
});

test('a new height under a finger moves nothing, then or at the lift', async () => {
  const roll = await openRoll({ parts: THREE_OCTAVES, ...SHORT });

  roll.touch();
  await roll.scrollTo({ top: OWN_PLACE });
  await roll.setHeight(LOWER);
  expect(roll.scroller.scrollTop).toBe(OWN_PLACE);

  roll.lift();
  await wait(SETTLE_MS + 100);
  expect(roll.scroller.scrollTop).toBe(OWN_PLACE);
});

test('a lower height keeps notes that were in view', async () => {
  const roll = await openRoll({ sequence: FAR_APART, ...TALL });

  expect(roll.notesShow(1)).toBe(true);

  await roll.setHeight(LOW_WIDE);
  expect(roll.notesShow(1)).toBe(true);
});

test('a lower height moves nothing under a finger, then or at the lift', async () => {
  const roll = await openRoll({ sequence: FAR_APART, ...TALL });

  roll.touch();
  await roll.setHeight(LOW_WIDE);

  expect(roll.scroller.scrollTop).toBe(0);

  roll.lift();
  await wait(SETTLE_MS + 100);
  expect(roll.scroller.scrollTop).toBe(0);
});

test('a new height redraws the fades with no scroll', async () => {
  const roll = await openRoll({ sequence: FAR_APART, ...TALL });

  expect(roll.fades()).toEqual([]);

  await roll.setHeight({ ...TALL, height: 700 });
  expect(roll.scroller.scrollTop).toBe(0);
  expect(roll.fades()).toEqual(['below']);
});

test('a lower height in the frame of a new bar still shows its notes', async () => {
  const roll = await openRoll({ sequence: FAR_APART, current: 0, ...TALL });

  // No frame between the two: the roll is not yet told of its height.
  const { container } = roll.screen;

  container.style.height = `${String(LOW_WIDE.height)}px`;
  await roll.rerender({ current: 1 });
  await frames();

  expect(roll.lowestAtBottom(2)).toBe(true);
});

test('a narrowing in the frame of a new bar keeps following', async () => {
  const roll = await openRoll({ current: 0, ...WIDE });

  await roll.play(1, 11);
  expect(roll.first(9)).toBe(true);

  // As App, which polls before the browser tells of the new size.
  roll.screen.container.style.width = `${String(PHONE.width)}px`;
  await roll.rerender({ current: 12 });

  expect(roll.first(13)).toBe(true);
  await roll.play(13, 13);
  expect(roll.first(14)).toBe(true);
});

test('a widening in the frame of a new bar keeps the user’s own place', async () => {
  // Bar 6 plays while the user looks at bar 2.
  const roll = await openRoll({ current: 5 });

  await roll.scrollToBar(2);
  roll.screen.container.style.width = `${String(WIDE.width)}px`;
  await roll.rerender({ current: 6 });

  expect(roll.first(2)).toBe(true);
});

test('a widening in the frame of a new bar keeps following', async () => {
  const roll = await openRoll({ current: 0 });

  await roll.play(1, 15);
  expect(roll.first(16)).toBe(true);

  roll.screen.container.style.width = `${String(WIDE.width)}px`;
  await roll.rerender({ current: 0 });

  expect(roll.scroller.scrollLeft).toBe(0);
});
