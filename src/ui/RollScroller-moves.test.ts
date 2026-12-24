import { expect, test } from 'vitest';

import { midi } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';

import { ARP, NEAR, box, propsOf, sizeTo } from './roll-fixtures';
import {
  DEGREES,
  ENDS_APART,
  PHONE,
  SHORT,
  THREE_OCTAVES,
  WIDE,
  openRoll,
  wait,
} from './roll-moves-fixtures';
import { SETTLE_MS } from './row-hold.js';

test('opens at the bar it is given', async () => {
  const roll = await openRoll({ opensAt: 4 });

  expect(roll.first(5)).toBe(true);

  await roll.screen.unmount();

  const last = await openRoll({ opensAt: 15, ...WIDE });
  const { scrollLeft, scrollWidth, clientWidth } = last.scroller;

  expect(scrollWidth - clientWidth - scrollLeft).toBeLessThanOrEqual(NEAR);
  expect(last.whole(16)).toBe(true);
});

test('opens with the bar’s notes in view', async () => {
  const roll = await openRoll({ opensAt: 2, ...SHORT });

  expect(roll.notesShow(3)).toBe(true);

  await roll.screen.unmount();

  const tall = await openRoll({ opensAt: 2, parts: THREE_OCTAVES, ...SHORT });

  expect(tall.notesShow(3)).toBe(false);
  expect(tall.lowestAtBottom(3)).toBe(true);
});

test('turns the page when a bar out of view starts', async () => {
  const roll = await openRoll({ current: 0, ...SHORT });

  await roll.scrollTo({ top: 0 });
  await roll.rerender({ current: 1 });

  expect(roll.first(2)).toBe(true);
  expect(roll.notesShow(2)).toBe(true);
});

test('turns only past the last bar in view, and back to the start', async () => {
  const roll = await openRoll({ current: 0, ...WIDE });

  await roll.play(1, 3);
  expect(roll.scroller.scrollLeft).toBe(0);

  await roll.play(4, 4);
  expect(roll.first(5)).toBe(true);

  await roll.play(5, 15);
  await roll.play(0, 0);
  expect(roll.scroller.scrollLeft).toBe(0);
});

test('stays where the user scrolled', async () => {
  const roll = await openRoll({ current: 0 });

  await roll.play(1, 1);
  await roll.scrollToBar(9);
  await roll.play(2, 4);
  expect(roll.first(9)).toBe(true);

  await roll.scrollToBar(5);
  await roll.play(5, 5);
  expect(roll.first(6)).toBe(true);
});

test('a finger holds a turn until it lifts', async () => {
  const roll = await openRoll({ current: 0 });

  roll.touch();
  await roll.rerender({ current: 1 });
  await wait(SETTLE_MS + 100);
  expect(roll.first(1)).toBe(true);

  roll.lift();
  expect(roll.first(1)).toBe(true);
  await expect.poll(() => roll.first(2)).toBe(true);
});

test('another part keeps the sideways place', async () => {
  const parts = { ...ARP, bass: { ...DEFAULT_PARTS.bass, on: true } };
  const roll = await openRoll({ parts, opensAt: 8, ...SHORT });
  const left = roll.scroller.scrollLeft;
  const { sequence } = propsOf({ degrees: DEGREES, parts, part: 'bass' });

  await roll.scrollTo({ top: 0 });
  await roll.rerender({ part: 'bass', sequence });

  expect(roll.scroller.scrollLeft).toBe(left);
  expect(roll.notesShow(9)).toBe(true);
});

test('a new size keeps the shown bar', async () => {
  const roll = await openRoll();

  await roll.scrollToBar(12);
  await roll.resize({ width: 852, height: 300 });
  expect(roll.whole(12)).toBe(true);

  await roll.resize(PHONE);
  expect(roll.whole(12)).toBe(true);
});

test('a new size keeps the shown bar while it plays', async () => {
  const roll = await openRoll({ current: 0 });

  await roll.play(1, 11);
  expect(roll.first(12)).toBe(true);

  await roll.resize({ width: 852, height: 300 });
  expect(roll.whole(12)).toBe(true);
  expect(roll.notesShow(12)).toBe(true);

  await roll.resize(PHONE);
  expect(roll.whole(12)).toBe(true);
});

test('a new size keeps the playing bar, after bars that turned no page', async () => {
  const roll = await openRoll({ current: 0, ...WIDE });

  await roll.play(1, 8);
  expect(roll.first(9)).toBe(true);
  await roll.play(9, 11);
  expect(roll.first(9)).toBe(true);

  await roll.resize(PHONE);
  expect(roll.whole(12)).toBe(true);

  await roll.play(12, 12);
  expect(roll.first(13)).toBe(true);
});

test('a scroll the browser makes before the new width is told moves no bar', async () => {
  const narrow = { width: 320, height: 700 };
  const roll = await openRoll({ opensAt: 15, ...narrow });
  const before = box(roll.bar(1)).width;

  // As a browser may: laid out wider, and so short of the last bar's place, before it says so.
  sizeTo(roll.screen.container, 600, narrow.height);
  roll.scroller.dispatchEvent(new Event('scroll'));
  await expect.poll(() => box(roll.bar(1)).width).not.toBe(before);
  await expect.poll(() => roll.whole(16)).toBe(true);
});

/** The roll's own sequence, an octave down. */
const octaveLower = ({ props }: Awaited<ReturnType<typeof openRoll>>) => ({
  ...props.sequence,
  events: props.sequence.events.map((event) => ({ ...event, pitch: midi(event.pitch - 12) })),
});

test('new notes while open come into view', async () => {
  const roll = await openRoll({ opensAt: 4, parts: THREE_OCTAVES, ...SHORT });

  await roll.scrollTo({ top: 0 });
  await roll.rerender({ sequence: octaveLower(roll) });

  expect(roll.lowestAtBottom(5)).toBe(true);
});

test('new notes under a finger come into view once it lifts', async () => {
  const roll = await openRoll({ opensAt: 4, parts: THREE_OCTAVES, ...SHORT });

  await roll.scrollTo({ top: 0 });
  roll.touch();
  await roll.rerender({ sequence: octaveLower(roll) });
  await wait(SETTLE_MS + 100);
  expect(roll.scroller.scrollTop).toBe(0);

  roll.lift();
  await expect.poll(() => roll.lowestAtBottom(5)).toBe(true);
});

test('opens wide near the end with the bar’s own notes in view', async () => {
  const roll = await openRoll({ sequence: ENDS_APART, opensAt: 15, width: 1440, height: 300 });

  expect(roll.notesShow(16)).toBe(true);
});
