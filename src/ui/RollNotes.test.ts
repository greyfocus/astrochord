import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';

import type { NoteEvent } from '$core/arrangement';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { DEFAULT_PARTS } from '$state/parts';

import { box, everyStep, semitones } from './roll-fixtures';
import RollNotes from './RollNotes.svelte';
import { everyCell, studioOf } from './views-fixtures';

function propsOf(cells: number, meter: Meter = '4/4') {
  return {
    part: 'arp' as const,
    sequence: everyCell(cells, meter),
    rows: semitones(84, 96),
    meter,
    cells: stepCount(cells),
    stepWidth: 20,
    rowHeight: 10,
    position: null,
    firstBar: () => 0,
  };
}

/** Where the lines of one kind stand, in steps. */
function linesAt(container: Element, kind: string): number[] {
  const path = container.querySelector(`[data-line="${kind}"]`)?.getAttribute('d') ?? '';

  return [...path.matchAll(/M([\d.]+) /g)].map((found) => Number(found[1]));
}

test('draws a line for each cell, the count’s on every third of twelve', async () => {
  const { container } = await render(RollNotes, { props: propsOf(12) });
  const kinds = ['bar', 'half', 'count', 'step'].map((kind) => linesAt(container, kind));

  expect(kinds[0]).toEqual([0]);
  expect(kinds[1]).toEqual([]);
  expect(kinds[2]).toEqual([4, 8, 12]);
  expect(kinds.flat()).toHaveLength(12);
});

test('keeps a 6/8 bar’s half and counts on a finer grid', async () => {
  const { container } = await render(RollNotes, { props: propsOf(24, '6/8') });

  expect(linesAt(container, 'bar')).toEqual([0]);
  expect(linesAt(container, 'half')).toEqual([6]);
  expect(linesAt(container, 'count')).toEqual([2, 4, 8, 10]);
  expect(linesAt(container, 'step')).toHaveLength(18);
});

test.each<{ cells: number; meter: Meter; perCount: number }>([
  { cells: 9, meter: '3/4', perCount: 3 },
  { cells: 18, meter: '3/4', perCount: 6 },
  { cells: 24, meter: '4/4', perCount: 6 },
  { cells: 32, meter: '4/4', perCount: 8 },
])(
  'draws $cells cells a bar in $meter over two bars, $perCount to a count',
  async ({ cells, meter, perCount }) => {
    const size = stepsPerBar(meter);
    const props = { ...propsOf(cells, meter), sequence: everyCell(cells, meter) };
    const sequence = { ...props.sequence, length: stepCount(2 * size) };
    const { container } = await render(RollNotes, { props: { ...props, sequence } });
    const all = Array.from({ length: 2 * cells }, (_, cell) => cell);
    // The places are written in full, and read back here as far as their digits go.
    const at = (cell: number) => expect.closeTo((cell * size) / cells) as number;

    expect(linesAt(container, 'bar')).toEqual([at(0), at(cells)]);
    expect(linesAt(container, 'half')).toEqual([]);
    expect(linesAt(container, 'count')).toEqual(
      all.filter((cell) => cell % perCount === 0 && cell % cells !== 0).map(at),
    );
    expect(linesAt(container, 'step')).toEqual(all.filter((cell) => cell % perCount !== 0).map(at));
  },
);

test('draws its notes when scrolled past the start, as Safari’s overscroll does', async () => {
  const props = {
    part: 'arp' as const,
    sequence: everyStep(60, 'C'),
    rows: semitones(48, 72),
    meter: '4/4' as const,
    cells: stepCount(16),
    stepWidth: 20,
    rowHeight: 10,
    position: null,
    firstBar: () => -1,
  };
  const { container } = await render(RollNotes, { props });

  await expect.poll(() => container.querySelectorAll('[data-note]').length).toBe(16);
});

test('draws a tied note on past the bar line, named within its first bar', async () => {
  const sequence = everyStep(60, 'C');
  const [first] = sequence.events;
  const held = { ...first, length: duration(32), ringsOn: [first?.name] } as NoteEvent;
  const props = {
    part: 'chords' as const,
    sequence: { length: stepCount(32), events: [held] },
    rows: semitones(48, 72),
    meter: '4/4' as const,
    cells: stepCount(16),
    stepWidth: 20,
    rowHeight: 20,
    position: null,
    firstBar: () => 0,
  };
  const { container } = await render(RollNotes, { props });
  const width = (selector: string) =>
    container.querySelector(selector)?.getBoundingClientRect().width;

  await expect.poll(() => container.querySelectorAll('[data-note]').length).toBe(1);
  // The slot clips what is outside it, so it must hold all of the note.
  expect(width('[data-note]')).toBe(32 * 20 - 1);
  expect(width('.slot')).toBe(32 * 20);
  expect(width('.slot > .place > .name-box')).toBe(16 * 20);
});

test('keeps the elements of its names when an edit shifts the notes’ starts', async () => {
  const props = { ...propsOf(16), sequence: everyStep(90, 'F#') };
  const screen = await render(RollNotes, { props });
  const names = () => [...screen.container.querySelectorAll('.name')];

  await expect.poll(() => names().length).toBe(2 * props.sequence.events.length);

  const before = names();
  const events = props.sequence.events.map((event) => ({
    ...event,
    start: position(event.start + 0.5),
  }));

  await screen.rerender({ sequence: { ...props.sequence, events } });
  expect(names().map((name, i) => name === before[i])).not.toContain(false);
});

test.each(['fast', 'slow'] as const)(
  'a %s strum is a staircase: each note at its own start, all ending together',
  async (strum) => {
    const studio = studioOf([1], {
      chords: { ...DEFAULT_PARTS.chords, voicing: 'close', strum },
    });
    const { container } = await render(RollNotes, {
      props: {
        ...propsOf(16),
        part: 'chords' as const,
        sequence: studio.sequence,
        rows: semitones(48, 72),
      },
    });
    const gap = (strum === 'fast' ? 0.125 : 0.5) * propsOf(16).stepWidth;
    const notes = () => [...container.querySelectorAll('[data-note]')].map(box);

    await expect.poll(() => notes().length).toBe(3);

    const lefts = notes().map((note) => note.left);
    const rights = notes().map((note) => note.right);

    expect((lefts[1] ?? 0) - (lefts[0] ?? 0)).toBeCloseTo(gap, 1);
    expect((lefts[2] ?? 0) - (lefts[1] ?? 0)).toBeCloseTo(gap, 1);
    expect(rights[1]).toBeCloseTo(rights[0] ?? 0, 1);
    expect(rights[2]).toBeCloseTo(rights[0] ?? 0, 1);
  },
);

test('puts a note on the row its pitch has in the list, whatever the pitches’ order', async () => {
  const given = propsOf(16);
  const events = given.sequence.events
    .slice(0, 1)
    .map((event) => ({ ...event, pitch: midi(38), name: pitchName(noteName('D'), midi(38)) }));
  const rows = [midi(37), midi(38), midi(36)];
  const sequence = { ...given.sequence, events };
  const { container } = await render(RollNotes, { props: { ...given, rows, sequence } });

  await expect.poll(() => container.querySelector('.slot')).not.toBeNull();
  expect(container.querySelector<HTMLElement>('.slot')?.style.top).toBe('10px');
  expect(
    [...container.querySelectorAll('[data-row]')].map((row) => row.getAttribute('data-row')),
  ).toEqual(['37', '38', '36']);
});
