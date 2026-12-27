/** A long loop's notes come to the drawing over several frames, so that none holds up the sound. */
import { tick } from 'svelte';
import { afterEach, expect, test, vi } from 'vitest';
import type { NoteEvent, Sequence } from '$core/arrangement';
import { partSequence } from '$core/readout';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { ARP, NEAR, mount, propsOf } from './roll-fixtures';

/** The most notes added to the page at once. */
const MOST_AT_ONCE = 24;
const BARS = 16;
const STEPS_PER_BAR = 16;
const LATE_BAR = 12;
const LAST_BAR = BARS - 1;
/** A desktop's window, which holds several bars. */
const WIDE = { width: 1440, height: 900 };

const LONG = {
  degrees: Array.from({ length: BARS }, (_, i) => ((i % 7) + 1) as 1),
  parts: { arp: { ...DEFAULT_PARTS.arp, ...ARP.arp, rate: '1/16', octaves: 3 } },
} as const;

let observer: MutationObserver | null = null;

afterEach(() => {
  observer?.disconnect();
  vi.restoreAllMocks();
});

/** The starts of the notes added to the page, as one list for each time the page was changed. */
function watchNotes(): number[][] {
  const added: number[][] = [];

  observer?.disconnect();
  observer = new MutationObserver((records) => {
    const nodes = records
      .flatMap((record) => [...record.addedNodes])
      .filter((node) => node instanceof Element);
    // A set: a note may be told of by itself and again inside what was added around it.
    const notes = new Set(
      nodes.flatMap((node) => [
        ...(node.matches('[data-note]') ? [node] : []),
        ...node.querySelectorAll('[data-note]'),
      ]),
    );

    if (notes.size > 0)
      added.push([...notes].map((note) => Number(note.getAttribute('data-step'))));
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return added;
}

const most = (added: readonly number[][]) => Math.max(0, ...added.map((steps) => steps.length));

test('adds no more than a batch at a time, and in the end all of them', async () => {
  const added = watchNotes();
  const roll = await mount(LONG);
  const all = roll.props.sequence.events.length;

  expect(all).toBeGreaterThan(MOST_AT_ONCE);
  await expect.poll(() => roll.all('[data-note]').length).toBe(all);
  expect(most(added)).toBeLessThanOrEqual(MOST_AT_ONCE);
});

test('draws the notes of the bar it opens at first', async () => {
  const added = watchNotes();
  const roll = await mount({ ...LONG, opensAt: LATE_BAR });

  await expect.poll(() => roll.all('[data-note]').length).toBe(roll.props.sequence.events.length);

  const first = added[0] ?? [];

  expect(Math.min(...first)).toBe(LATE_BAR * STEPS_PER_BAR);
});

test('another part with more notes gets them in batches too', async () => {
  const roll = await mount(LONG);
  const all = roll.props.sequence.events.length;
  const chords = propsOf({ ...LONG, part: 'chords' });

  await expect.poll(() => roll.all('[data-note]').length).toBe(all);
  await roll.screen.rerender({ ...chords, sequence: partSequence(chords.sequence, 'chords') });
  await expect.poll(() => roll.all('[data-note]').length).toBe(chords.sequence.events.length);

  const added = watchNotes();

  await roll.screen.rerender(roll.props);
  await expect.poll(() => roll.all('[data-note]').length).toBe(all);
  expect(most(added)).toBeLessThanOrEqual(MOST_AT_ONCE);
});

test('another part starts with the notes of the bar in view', async () => {
  const roll = await mount({ ...LONG, part: 'chords' });
  const barWidth = roll.one('[data-bar]').getBoundingClientRect().width;
  // The roll hears of a scroll before this does: its listener came first.
  const scrolled = new Promise((resolve) => {
    roll.scroller.addEventListener('scroll', resolve, { once: true });
  });

  roll.scroller.scrollLeft = LATE_BAR * barWidth;
  await scrolled;

  const added = watchNotes();
  const arp = propsOf(LONG);

  await roll.screen.rerender(arp);
  await expect.poll(() => roll.all('[data-note]').length).toBe(arp.sequence.events.length);
  expect(Math.min(...(added[0] ?? []))).toBe(LATE_BAR * STEPS_PER_BAR);
});

type Roll = Awaited<ReturnType<typeof mount>>;

/** The bars, from 0, of which any shows right of the keyboard. */
function barsInView(roll: Roll): number[] {
  const left = roll.one('.key').getBoundingClientRect().right;
  const right = roll.scroller.getBoundingClientRect().left + roll.scroller.clientWidth;

  return roll
    .all('[data-bar]')
    .filter((bar) => {
      const box = bar.getBoundingClientRect();

      return box.right > left + NEAR && box.left < right - NEAR;
    })
    .map((bar) => Number(bar.dataset['bar']));
}

/** No batch with a note of a bar out of view comes before one with a note in view. */
function expectInViewFirst(added: readonly number[][], inView: readonly number[]): void {
  const shows = (step: number) => inView.includes(Math.floor(step / STEPS_PER_BAR));
  const firstOut = added.findIndex((steps) => !steps.every(shows));
  const lastIn = added.reduce((last, steps, i) => (steps.some(shows) ? i : last), -1);

  expect(inView.length).toBeGreaterThan(1);
  expect(firstOut).toBeGreaterThanOrEqual(0);
  expect(lastIn).toBeLessThanOrEqual(firstOut);
}

test('opened at the last bar on a wide screen, draws all the bars in view first', async () => {
  const added = watchNotes();
  const roll = await mount({ ...LONG, ...WIDE, opensAt: LAST_BAR });

  expectInViewFirst(added, barsInView(roll));
});

test('switched while the last bar in view plays, draws all the bars in view first', async () => {
  const roll = await mount({ ...LONG, ...WIDE, part: 'chords' });
  const barWidth = roll.one('[data-bar]').getBoundingClientRect().width;
  const scrolled = new Promise((resolve) => {
    roll.scroller.addEventListener('scroll', resolve, { once: true });
  });

  roll.scroller.scrollLeft = LATE_BAR * barWidth;
  await scrolled;

  const inView = barsInView(roll);
  const current = inView.at(-1) as number;

  await roll.screen.rerender({ ...roll.props, current });

  const added = watchNotes();
  const arp = { ...propsOf({ ...LONG, ...WIDE }), current };

  await roll.screen.rerender(arp);
  await expect.poll(() => roll.all('[data-note]').length).toBe(arp.sequence.events.length);
  expect(barsInView(roll)).toEqual(inView);
  expectInViewFirst(added, inView);
});

const HELD_FROM = 8;
const HELD_BARS = 5;
const FIVE = [
  ['C', 60],
  ['D', 62],
  ['E', 64],
  ['F', 65],
  ['G', 67],
] as const;
const CHORD = [
  ['C', 48],
  ['E', 52],
  ['G', 55],
] as const;

/** Bars 1 to 8 strike five notes each, bars 9 to 13 hold one chord, bars 14 to 16 strike others. */
function heldAfterStrikes(): Sequence {
  const note = (bar: number, name: string, pitch: number, bars = 1) => ({
    start: position(bar * STEPS_PER_BAR),
    length: duration(bars * STEPS_PER_BAR),
    pitch: midi(pitch),
    name: pitchName(noteName(name), midi(pitch)),
    ringsOn: Array.from({ length: bars - 1 }, () => pitchName(noteName(name), midi(pitch))),
    part: 'arp',
  });
  const strikes = (bar: number) => FIVE.map(([name, pitch]) => note(bar, name, pitch));
  const events = [
    ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(strikes),
    ...CHORD.map(([name, pitch]) => note(HELD_FROM, name, pitch, HELD_BARS)),
    ...[13, 14, LAST_BAR].flatMap(strikes),
  ];

  return { length: stepCount(BARS * STEPS_PER_BAR), events: events as unknown as NoteEvent[] };
}

test('draws the notes ringing into the bar it opens at with the first batch', async () => {
  const added = watchNotes();
  const roll = await mount({ ...LONG, opensAt: LATE_BAR, sequence: heldAfterStrikes() });
  const held = (steps: readonly number[]) =>
    steps.filter((step) => step === HELD_FROM * STEPS_PER_BAR);

  expect(held(added[0] ?? [])).toHaveLength(3);
  await expect.poll(() => roll.all('[data-note]').length).toBe(roll.props.sequence.events.length);
  expect(most(added)).toBeLessThanOrEqual(MOST_AT_ONCE);
});

// In the frame's own task, batches would follow each other with no room for the player's ticks.
test('adds a batch in a task of its own, after the frame', async () => {
  const roll = await mount(LONG);
  const chords = propsOf({ ...LONG, part: 'chords' });
  const frames: FrameRequestCallback[] = [];

  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));
  await roll.screen.rerender({ ...chords, sequence: partSequence(chords.sequence, 'chords') });
  await expect.poll(() => frames.length).toBeGreaterThan(0);

  const before = roll.all('[data-note]').length;

  frames.splice(0).forEach((frame) => {
    frame(performance.now());
  });
  await tick();
  expect(roll.all('[data-note]')).toHaveLength(before);
  await expect.poll(() => roll.all('[data-note]').length).toBeGreaterThan(before);
});

// What the browser skips it neither lays out nor styles, which keeps opening and switching quick.
test('leaves the notes far out of view for the browser to skip', async () => {
  const roll = await mount(LONG);
  const names = () => roll.all('[data-note] .name');
  const drawn = (name: Element | undefined) =>
    name?.checkVisibility({ contentVisibilityAuto: true });

  await expect.poll(() => names().length).toBe(roll.props.sequence.events.length);
  await expect.poll(() => drawn(names()[0])).toBe(true);
  await expect.poll(() => drawn(names().at(-1))).toBe(false);

  roll.scroller.scrollLeft = roll.scroller.scrollWidth;
  await expect.poll(() => drawn(names().at(-1))).toBe(true);
});
