/** The large roll drawn in a box of set size, and ways to measure what is in it. */
import { render } from 'vitest-browser-svelte';
import { expect } from 'vitest';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { partSequence } from '$core/readout';
import { midi, noteName, pitchName } from '$core/theory';
import type { Midi, PitchClass } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Meter, StepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import RollScroller from './RollScroller.svelte';
import { studioOf } from './views-fixtures';

/** A rounding difference between two boxes that are meant to meet. */
export const NEAR = 1;

export interface Setup {
  readonly part?: Part;
  readonly parts?: Partial<Parts>;
  readonly meter?: Meter;
  /** The cells of a bar; its sixteenths when not given. */
  readonly cells?: StepCount;
  readonly degrees?: Parameters<typeof studioOf>[0];
  /** The pitch class of the key's tonic. */
  readonly tonic?: number;
  readonly at?: number;
  /** The bar playing; none when stopped. */
  readonly current?: number;
  readonly opensAt?: number;
  readonly sequence?: Sequence;
  readonly width?: number;
  readonly height?: number;
}

/** A key with sharps, whose names are wider than the others'. */
export const F_SHARP = 6;

/** The degrees of C, G, Am and F, one bar each. */
export const LOOP = { tonic: 1, dominant: 5, submediant: 6, subdominant: 4 } as const;

/** A phone's width, and a height that holds the rows of most parts. */
const PHONE = { width: 393, height: 600 };

export const ARP = { arp: { ...DEFAULT_PARTS.arp, on: true } };

/** The loop the roll shows parts of. */
function studioFor({ degrees, tonic }: Setup, parts: Partial<Parts>, meter: Meter) {
  const settings = { meter, ...(tonic !== undefined && { tonic: tonic as PitchClass }) };

  return studioOf(degrees ?? Object.values(LOOP), parts, settings);
}

export function propsOf({ part = 'arp', parts = ARP, meter = '4/4', ...setup }: Setup) {
  const studio = studioFor(setup, parts, meter);

  return {
    part,
    sequence: setup.sequence ?? partSequence(studio.sequence, part),
    chords: studio.chords,
    meter,
    cells: setup.cells ?? stepsPerBar(meter),
    position: setup.at === undefined ? null : position(setup.at),
    current: setup.current ?? null,
    opensAt: setup.opensAt ?? 0,
    label: 'Arp notes, drawn',
  };
}

export async function mount(setup: Setup = {}) {
  const props = propsOf(setup);
  // Of its size before the roll is drawn, as the dialog is.
  const target = document.body.appendChild(document.createElement('div'));

  sizeTo(target, setup.width ?? PHONE.width, setup.height ?? PHONE.height);
  // Theme.svelte, which sets it, is not rendered here.
  target.style.setProperty('--row-fade', '1.5rem');

  const screen = await render(RollScroller, { target, props });
  const { container } = screen;

  const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)];
  const one = (selector: string) => all(selector)[0] as HTMLElement;
  const scroller = one('.roll-scroll');

  /** The keyboard's right edge, and the width of a step, once all is placed. */
  const sizes = () => {
    const keys = one('[data-pitch].key').getBoundingClientRect();
    const bar = one('[data-bar]').getBoundingClientRect();

    return { keys, sw: bar.width / stepsPerBar(props.meter) };
  };

  // A long loop's notes come in batches.
  await expect.poll(() => all('[data-note]').length).toBe(props.sequence.events.length);

  return { screen, props, all, one, scroller, sizes };
}

/** Sizes the box the roll fills, as a rotation or a window's resize does. */
export function sizeTo(box: HTMLElement, width: number, height: number): void {
  box.style.width = `${String(width)}px`;
  box.style.height = `${String(height)}px`;
}

/** Every pitch from `high` down to `low`, as a roll's rows are listed. */
export const semitones = (low: number, high: number): readonly Midi[] =>
  Array.from({ length: high - low + 1 }, (_, i) => midi(high - i));

export const box = (element: Element) => element.getBoundingClientRect();
export const middle = (element: Element) => box(element).top + box(element).height / 2;

/** A hand-made loop of one bar with a note of one pitch on every step. */
export function everyStep(pitch: number, name: string): Sequence {
  const events = Array.from({ length: 16 }, (_, at) => ({
    start: position(at),
    length: duration(1),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    part: 'arp',
  }));

  return { length: stepCount(16), events: events as unknown as NoteEvent[] };
}

/** Whether a label that wraps out of sight when it has no room is in its box. */
export function shownIn(label: Element, frame: Element): boolean {
  return box(label).top < box(frame).bottom - NEAR;
}

export function inside(inner: Element, outer: Element): boolean {
  const [a, b] = [box(inner), box(outer)];

  return (
    a.left >= b.left - NEAR &&
    a.right <= b.right + NEAR &&
    a.top >= b.top - NEAR &&
    a.bottom <= b.bottom + NEAR
  );
}
