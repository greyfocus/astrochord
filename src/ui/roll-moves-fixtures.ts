/** The large roll over sixteen bars, moving, and where its bars and notes stand. */
import { expect } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, step, stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { NEAR, box, mount, sizeTo } from './roll-fixtures';
import type { Setup } from './roll-fixtures';

/** The degrees of C, G, Am and F, four times over. */
const LOOP = { tonic: 1, dominant: 5, submediant: 6, subdominant: 4 } as const;

export const DEGREES = Array.from({ length: 4 }, () => Object.values(LOOP)).flat();

export const PHONE = { width: 393, height: 700 };
export const WIDE = { width: 1440, height: 900 };
export const SHORT = { width: 393, height: 300 };

/** As Theme.svelte has it, at the usual text size. */
export const FADE = 24;

export const THREE_OCTAVES = { arp: { ...DEFAULT_PARTS.arp, on: true, octaves: 3 } } as const;

const STEPS_PER_BAR = 16;
const QUARTER_STEPS = 4;

/** Waits out the frame in which the browser tells of a scroll. */
export const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Roll = Awaited<ReturnType<typeof mount>>;

/** Where bars stand, between the keyboard and the right edge. Bars are numbered from 1. */
function barsOf({ all, one, scroller }: Roll) {
  const bar = (number: number) => one(`[data-bar="${String(number - 1)}"]`);
  const across = () => ({
    left: box(one('.key')).right,
    right: box(scroller).left + scroller.clientWidth,
  });
  const whole = (number: number) =>
    box(bar(number)).left >= across().left - NEAR &&
    box(bar(number)).right <= across().right + NEAR;
  const first = (number: number) => Math.abs(box(bar(number)).left - across().left) <= NEAR;
  const notesOf = (number: number) =>
    all('[data-note]').filter(
      (note) => Math.floor(Number(note.dataset['step']) / STEPS_PER_BAR) === number - 1,
    );

  return { bar, across, whole, first, notesOf };
}

/** Where a bar's notes stand under the ruler. */
function notesIn(roll: Roll, notesOf: (number: number) => HTMLElement[]) {
  const { one, scroller } = roll;
  const down = () => ({
    top: box(one('.top')).bottom,
    bottom: box(scroller).top + scroller.clientHeight,
  });
  const noteShows = (note: Element) =>
    box(note).top >= down().top - NEAR && box(note).bottom <= down().bottom + NEAR;
  const notesShow = (number: number) =>
    notesOf(number).length > 0 && notesOf(number).every(noteShows);

  /** The bar's lowest note stands at the bottom, at most a fade above it. */
  const lowestAtBottom = (number: number) => {
    const lowest = Math.max(...notesOf(number).map((note) => box(note).bottom));
    const gap = down().bottom - lowest;

    return gap >= -NEAR && gap <= FADE + 2 * NEAR;
  };

  return { down, notesShow, lowestAtBottom };
}

/** What happens to the roll: the loop plays on, the user scrolls, the window changes. */
function movesOf(roll: Roll, { bar, across }: ReturnType<typeof barsOf>) {
  const { screen, scroller } = roll;

  const rerender = async (changes: Setup & Record<string, unknown>) => {
    await screen.rerender({ ...roll.props, ...changes });
    await frames();
  };

  const play = async (from: number, to: number) => {
    for (let current = from; current <= to; current += 1) await rerender({ current });
  };

  const scrollTo = async (place: ScrollToOptions) => {
    scroller.scrollTo(place);
    await frames();
  };

  const scrollToBar = (number: number) =>
    scrollTo({ left: scroller.scrollLeft + box(bar(number)).left - across().left });

  /** Sizes it anew and waits for the steps to have followed. */
  const resize = async ({ width, height }: typeof PHONE) => {
    const before = box(bar(1)).width;

    sizeTo(screen.container, width, height);
    await expect.poll(() => box(bar(1)).width).not.toBe(before);
    await frames();
  };

  /** A new height alone, which the steps do not follow. */
  const setHeight = async ({ width, height }: typeof PHONE) => {
    sizeTo(screen.container, width, height);
    await frames();
  };

  /** A finger on the roll, and its lift. */
  const touch = () => {
    const touches = [new Touch({ identifier: 1, target: scroller })];

    scroller.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches }));
  };

  const lift = () => {
    scroller.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [] }));
  };

  return { rerender, play, scrollTo, scrollToBar, resize, setHeight, touch, lift };
}

/** Sixteen bars on the smallest common phone, unless stated. */
export async function openRoll(setup: Setup = {}) {
  const roll = await mount({ degrees: DEGREES, ...PHONE, ...setup });
  const bars = barsOf(roll);
  const fades = () => roll.all('[data-fade]').map((fade) => fade.dataset['fade']);

  await frames();

  return { ...roll, ...bars, ...notesIn(roll, bars.notesOf), ...movesOf(roll, bars), fades };
}

/** A note of a sixteenth at each of these steps and pitches, over sixteen bars. */
function sequenceOf(notes: readonly { at: number; pitch: number }[]): Sequence {
  const events = notes.map(({ at, pitch }) => ({
    step: step(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName('C'), midi(pitch)),
    part: 'arp',
  }));

  return {
    length: stepCount(DEGREES.length * STEPS_PER_BAR),
    events: events as unknown as NoteEvent[],
  };
}

const MIDDLE = { at: 0, pitch: 60 };
const HIGH = { at: STEPS_PER_BAR, pitch: 84 };
const LOW = { at: STEPS_PER_BAR + QUARTER_STEPS, pitch: 36 };

/** A middle note in bar 1, and far above and below it two in bar 2. */
export const FAR_APART = sequenceOf([MIDDLE, HIGH, LOW]);

/** Tall enough for every row of the sequence above, and wide enough for three bars or more. */
export const TALL = { width: 1280, height: 1100 };

const BAR_13 = 12;
const BAR_16 = 15;
const LOW_END = { at: BAR_13 * STEPS_PER_BAR, pitch: 36 };
const HIGH_END = { at: BAR_16 * STEPS_PER_BAR, pitch: 84 };

/** A low note in bar 13, and far above it one in bar 16. */
export const ENDS_APART = sequenceOf([LOW_END, HIGH_END]);
