// The bass's views on the page: a saved page to mount, and where its keyboard stands.
import { expect } from 'vitest';
import { page } from 'vitest/browser';
import type { Part } from '$core/arrangement';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';
import { lane, memoryStore, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';

/** Room for the browser's rounding of a scroll position, in pixels. */
export const SLACK = 1;
export const OCTAVE = 12;
export const C0 = 24;
export const C1 = 36;

const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;
const WIDE_WIDTH = 1024;
const WIDE_HEIGHT = 768;

export const PHONE = [PHONE_WIDTH, PHONE_HEIGHT] as const;
export const WIDE = [WIDE_WIDTH, WIDE_HEIGHT] as const;
const MIDDLE_C = 60;
/** For a place in view, to one decimal. */
const TENTHS = 10;

export interface Saved {
  readonly degrees?: readonly number[];
  readonly seventh?: boolean;
  readonly parts?: { readonly [P in Part]?: Partial<Parts[P]> };
}

/** A saved page with the keyboard open. */
export function record({ degrees = [1], seventh = false, parts = {} }: Saved) {
  return {
    version: SAVE_VERSION,
    tonic: 0,
    keyboardOpen: true,
    progression: degrees.map((degree) => ({ degree, borrowed: false, seventh })),
    parts: {
      chords: { ...DEFAULT_PARTS.chords, ...parts.chords },
      arp: { ...DEFAULT_PARTS.arp, ...parts.arp },
      bass: { ...DEFAULT_PARTS.bass, ...parts.bass },
    },
  };
}

export async function mount([width, height]: readonly [number, number], saved: Saved) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({
    connectAudio: s.connectAudio,
    store: memoryStore(record(saved)),
  });

  return { s, screen };
}

export function element(screen: Screen, selector: string): HTMLElement {
  const found = screen.container.querySelector<HTMLElement>(selector);

  if (found === null) throw new Error(`nothing matches ${selector}`);

  return found;
}

export const keyboard = (screen: Screen) =>
  element(screen, '[role="group"][aria-label^="Keyboard"]').parentElement as HTMLElement;

export const keyAt = (screen: Screen, pitch: number) =>
  element(screen, `.keys [data-pitch="${String(pitch)}"]`);

export const firstKey = (screen: Screen) =>
  Number(element(screen, '.keys [data-pitch]').dataset['pitch']);

export function lowest(screen: Screen, part: Part): number {
  const notes = [...lane(screen, part).element().querySelectorAll('rect[data-pitch]')];

  return Math.min(...notes.map((each) => Number(each.getAttribute('data-pitch'))));
}

/** Where the lowest note of a part stands: from the keyboard's left edge, and from its end. */
export function placeOf(screen: Screen, part: Part) {
  const frame = keyboard(screen);
  const view = frame.getBoundingClientRect();
  const key = keyAt(screen, lowest(screen, part)).getBoundingClientRect();
  const white = keyAt(screen, firstKey(screen)).getBoundingClientRect().width;

  return {
    fromLeft: key.left - view.left,
    fromRight: view.right - key.right,
    white,
  };
}

/** Whether the keyboard starts at the part's lowest note, or as near as its end lets it. */
export function startsAt(screen: Screen, part: Part): boolean {
  const frame = keyboard(screen);
  const { fromLeft, fromRight, white } = placeOf(screen, part);
  // The white keys wholly to the left of the note: a black key starts over the one before.
  const before = Math.floor((fromLeft + frame.scrollLeft) / white);
  const expected = Math.min(before * white, frame.scrollWidth - frame.clientWidth);
  const whole = fromLeft >= -SLACK && fromRight >= -SLACK;

  return whole && Math.abs(frame.scrollLeft - expected) <= SLACK;
}

export const starts = (screen: Screen, part: Part) =>
  expect.poll(() => startsAt(screen, part), { message: `starts at the ${part}` }).toBe(true);

/** How far the keys at the left edge are from middle C's, in white keys: what is in view. */
export function inView(screen: Screen): number {
  const frame = keyboard(screen);
  const middle = keyAt(screen, MIDDLE_C).getBoundingClientRect();

  return (
    Math.round(((frame.getBoundingClientRect().left - middle.left) / middle.width) * TENTHS) /
    TENTHS
  );
}

/** Scrolls by hand to this many white keys from the left end. */
export function scrollTo(screen: Screen, whites: number): void {
  const white = keyAt(screen, firstKey(screen)).getBoundingClientRect().width;

  keyboard(screen).scrollLeft = whites * white;
}

export function scrollToEnd(screen: Screen): void {
  keyboard(screen).scrollLeft = keyboard(screen).scrollWidth;
}

const OCTAVES = 3;

export const WIDENED = { arp: { on: true, octaves: OCTAVES } } as const;
export const BASS_ON = { on: true } as const;
export const bassLane = (screen: Screen) => screen.getByRole('switch', { name: 'Bass lane' });
export const chordsLane = (screen: Screen) => screen.getByRole('switch', { name: 'Chords lane' });

const DEGREES: readonly number[] = [1, 2];

/** A row long enough that its end lies well past the chord part's lowest note. */
export const LONG = {
  degrees: DEGREES,
  seventh: true,
  parts: { chords: { voicing: 'spread' }, ...WIDENED },
} as const;
