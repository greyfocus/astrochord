import { describe, expect, test } from 'vitest';

import { barView, beyond, scrollFor, shownBarOf } from './roll-place.js';

/** Bars 100 wide, seen through 200. */
const WIDTH = 100;
const at = (from: number) => ({ from, to: from + 200 });

describe('barView', () => {
  test.each([
    [0, 0, 'whole'],
    [0, 1, 'whole'],
    [0, 2, 'none'],
    // A pixel cut off, on either side, is still whole; more is not.
    [1, 0, 'whole'],
    [1.5, 0, 'part'],
    [99, 2, 'whole'],
    [98.5, 2, 'part'],
    // A pixel showing, on either side, is still nothing.
    [99, 0, 'none'],
    [98.5, 0, 'part'],
    [1, 2, 'none'],
    [1.5, 2, 'part'],
  ])('from %s, bar %s is %s', (from, bar, expected) => {
    expect(barView(at(from), WIDTH, bar)).toBe(expected);
  });
});

describe('shownBarOf', () => {
  test('is the playing bar while any of it shows', () => {
    expect(shownBarOf(at(150), WIDTH, 3)).toBe(3);
    expect(shownBarOf(at(150), WIDTH, 1)).toBe(1);
  });

  test('else is the first whole bar', () => {
    expect(shownBarOf(at(150), WIDTH, 5)).toBe(2);
    expect(shownBarOf(at(150), WIDTH, null)).toBe(2);
    expect(shownBarOf(at(199), WIDTH, 0)).toBe(2);
  });

  test('takes a bar cut by no more than a pixel as whole', () => {
    expect(shownBarOf(at(101), WIDTH, null)).toBe(1);
    expect(shownBarOf(at(101.5), WIDTH, null)).toBe(2);
    expect(shownBarOf(at(0), WIDTH, null)).toBe(0);
  });

  test('else is the first bar in part', () => {
    const narrow = { from: 150, to: 210 };

    expect(shownBarOf(narrow, WIDTH, null)).toBe(1);
    expect(shownBarOf({ from: 199, to: 259 }, WIDTH, null)).toBe(2);
    expect(shownBarOf({ from: 198.5, to: 258 }, WIDTH, null)).toBe(1);
  });
});

describe('scrollFor', () => {
  /** A view of 200 over content of 1000, with fades of 20. */
  const view = (from: number) => ({ from, to: from + 200 });
  const move = (from: number, top: number, bottom: number) =>
    scrollFor(view(from), { from: top, to: bottom }, 1000, 20);

  test('stays when the notes are in the clear part', () => {
    expect(move(300, 320, 480)).toBe(300);
    expect(move(300, 319, 481)).toBe(300);
    expect(move(300, 318.5, 470)).toBe(298.5);
    expect(move(300, 330, 481.5)).toBe(301.5);
  });

  test('moves no further than it must', () => {
    expect(move(300, 250, 350)).toBe(230);
    expect(move(300, 500, 600)).toBe(420);
  });

  test('has no fade at an end, and a narrower one near it', () => {
    expect(move(0, 0, 100)).toBe(0);
    expect(move(800, 900, 1000)).toBe(800);
    // Ten pixels go on above, so the fade takes ten.
    expect(move(10, 20, 100)).toBe(10);
    expect(move(300, 5, 100)).toBe(0);
    expect(move(300, 900, 1000)).toBe(800);
  });

  test('puts the bottom of notes that do not fit at the bottom', () => {
    expect(move(300, 300, 700)).toBe(520);
    expect(move(600, 300, 700)).toBe(520);
    expect(move(300, 600, 1000)).toBe(800);
  });

  test('lets a fade overlap notes that fit the view but not its clear part', () => {
    // Ten pixels to spare: five above and five below.
    expect(move(300, 400, 590)).toBe(395);
    expect(move(600, 400, 590)).toBe(395);
    expect(move(300, 400, 600)).toBe(400);
    expect(scrollFor({ from: 300, to: 802 }, { from: 310, to: 810 }, 1000, 24)).toBe(309);
    expect(move(300, 0, 190)).toBe(0);
    expect(move(300, 810, 1000)).toBe(800);
  });

  test('does not scroll content that all shows', () => {
    expect(scrollFor(view(0), { from: 0, to: 150 }, 150, 20)).toBe(0);
  });
});

describe('beyond', () => {
  const view = { from: 100, to: 200 };
  const note = (from: number, to: number) => ({ from, to });

  test('tells the edges that notes go past, by more than a pixel', () => {
    expect(beyond(view, [note(99, 201)])).toEqual({ above: false, below: false });
    expect(beyond(view, [note(98.5, 120)])).toEqual({ above: true, below: false });
    expect(beyond(view, [note(180, 201.5)])).toEqual({ above: false, below: true });
    expect(beyond(view, [note(0, 20), note(300, 320)])).toEqual({ above: true, below: true });
    expect(beyond(view, [])).toEqual({ above: false, below: false });
  });
});
