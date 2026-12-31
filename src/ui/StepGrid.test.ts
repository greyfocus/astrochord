import { render } from 'vitest-browser-svelte';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { position, stepCount, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import StepGrid from './StepGrid.svelte';
import './Theme.svelte';
import { everyCell, studioOf } from './views-fixtures';

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

const squares = (container: Element) => [...container.querySelectorAll('[data-kind]')];

function props(studio: ReturnType<typeof studioOf>, at: number | null = null, bar = 0) {
  return {
    sequence: studio.sequence,
    chords: studio.chords,
    part: 'chords' as const,
    bar,
    meter: studio.settings.meter,
    cells: stepsPerBar(studio.settings.meter),
    position: at === null ? null : position(at),
  };
}

test('a block chord is one start named for the chord, then held squares, in four beats', async () => {
  const screen = await render(StepGrid, props(studioOf([1])));
  const cells = squares(screen.container);

  expect(cells).toHaveLength(16);
  expect(screen.container.querySelectorAll('[role="listitem"]')).toHaveLength(4);
  expect(cells[0]?.getAttribute('data-kind')).toBe('start');
  expect(cells[0]?.textContent.trim()).toBe('C');
  expect(cells.slice(1).every((c) => c.getAttribute('data-kind') === 'held')).toBe(true);
  expect(screen.container.querySelector('button')).toBeNull();
  await expect.element(screen.getByText('Chord part, bar 1 of 1')).toBeVisible();
});

test('boom-chick names the bass note, then the notes above it', async () => {
  const studio = studioOf([1], { chords: { ...DEFAULT_PARTS.chords, pattern: 'boom-chick' } });
  const screen = await render(StepGrid, props(studio));
  const labels = squares(screen.container)
    .filter((c) => c.getAttribute('data-kind') === 'start')
    .map((c) => c.textContent.trim());

  expect(labels.slice(0, 2)).toEqual(['C3', 'E3 G3']);
  expect(squares(screen.container).some((c) => c.getAttribute('data-accent') === 'true')).toBe(
    true,
  );
});

test('6/8 has two beats of six squares', async () => {
  const studio = studioOf([1], {}, { meter: '6/8' });
  const screen = await render(StepGrid, props(studio));

  expect(squares(screen.container)).toHaveLength(12);
  expect(screen.container.querySelectorAll('[role="listitem"]')).toHaveLength(2);
});

test('the square at the position is the current step, and only in the shown bar', async () => {
  const studio = studioOf([1, 5]);
  const here = await render(StepGrid, props(studio, 2.5));
  const current = here.container.querySelectorAll('[aria-current="step"]');

  expect(current).toHaveLength(1);
  expect(squares(here.container)[2]).toBe(current[0]);

  const elsewhere = await render(StepGrid, props(studio, 18, 0));

  expect(elsewhere.container.querySelectorAll('[aria-current="step"]')).toHaveLength(0);
});

test('captions the arpeggiator and names its notes', async () => {
  const studio = studioOf([1, 5], { arp: { ...DEFAULT_PARTS.arp, on: true } });
  const screen = await render(StepGrid, { ...props(studio, null, 1), part: 'arp' as const });

  await expect.element(screen.getByText('Arpeggiator, bar 2 of 2')).toBeVisible();
  expect(squares(screen.container)[0]?.textContent.trim()).toMatch(/^[A-G][♯♭]?\d$/);
});

/** The grid's room in a window: less the margins of what holds it. */
const MARGINS = 32;

async function fine(cells: number, meter: Meter, width: number, at: number | null = null) {
  await page.viewport(width, 800);

  const target = document.body.appendChild(document.createElement('div'));

  target.style.width = `${String(width - MARGINS)}px`;

  const given = {
    ...props(studioOf([1]), at),
    sequence: everyCell(cells, meter),
    part: 'arp' as const,
    meter,
    cells: stepCount(cells),
  };
  const screen = await render(StepGrid, { target, props: given });

  return { target, screen };
}

/** The lines of a name's text, as drawn. */
function textLines(cell: Element): DOMRect[] {
  const range = document.createRange();

  range.selectNodeContents(cell);

  return [...range.getClientRects()].filter((rect) => rect.width > 0);
}

const rowsOf = (cells: Element[]) =>
  new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().top))).size;

test.each([
  { cells: 12, meter: '4/4', width: 360, beats: 4, rows: 1 },
  { cells: 24, meter: '4/4', width: 360, beats: 4, rows: 1 },
  { cells: 32, meter: '4/4', width: 360, beats: 4, rows: 1 },
  { cells: 18, meter: '3/4', width: 360, beats: 3, rows: 1 },
  { cells: 24, meter: '6/8', width: 360, beats: 2, rows: 2 },
  { cells: 9, meter: '3/4', width: 360, beats: 3, rows: 1 },
  { cells: 24, meter: '3/4', width: 360, beats: 3, rows: 1 },
  { cells: 9, meter: '3/4', width: 1280, beats: 3, rows: 1 },
  { cells: 24, meter: '3/4', width: 1280, beats: 3, rows: 1 },
  { cells: 12, meter: '4/4', width: 1280, beats: 4, rows: 1 },
  { cells: 24, meter: '4/4', width: 1280, beats: 4, rows: 1 },
  { cells: 32, meter: '4/4', width: 1280, beats: 4, rows: 1 },
  { cells: 18, meter: '3/4', width: 1280, beats: 3, rows: 1 },
  { cells: 24, meter: '6/8', width: 1280, beats: 2, rows: 1 },
] as const)(
  '$cells cells in $meter at $width px: every name fits, $beats beats of $rows rows each',
  async ({ cells, meter, width, beats, rows }) => {
    const { target } = await fine(cells, meter, width);
    const shown = squares(target);

    expect(shown).toHaveLength(cells);
    expect(target.scrollWidth).toBeLessThanOrEqual(width - MARGINS);

    for (const cell of shown) {
      const lines = textLines(cell);

      expect(lines).toHaveLength(1);
      expect(lines[0]?.width).toBeLessThanOrEqual(cell.clientWidth);
      expect(cell.getBoundingClientRect().right).toBeLessThanOrEqual(
        target.getBoundingClientRect().right + 0.5,
      );
    }

    const listed = [...target.querySelectorAll('[role="listitem"]')];

    expect(listed).toHaveLength(beats);

    for (const beat of listed) {
      const own = squares(beat);

      expect(rowsOf(own)).toBe(rows);
      // A beat too long for a row breaks at its half.
      expect(rowsOf(own.slice(0, own.length / rows))).toBe(1);
    }
  },
);

test('the outlined square is the cell of a place between steps', async () => {
  const { target } = await fine(12, '4/4', 360, 4 / 3);
  const current = target.querySelectorAll('[aria-current="step"]');

  expect(current).toHaveLength(1);
  expect(squares(target)[1]).toBe(current[0]);
});

/** How many beats stand on each row of the grid. */
function beatsByRow(container: Element): number[] {
  const rows = new Map<number, number>();

  for (const beat of container.querySelectorAll('[role="listitem"]')) {
    const top = Math.round(beat.getBoundingClientRect().top);

    rows.set(top, (rows.get(top) ?? 0) + 1);
  }

  return [...rows.values()];
}

test.each([
  { cells: 24, meter: '4/4', width: 700, rows: [2, 2] },
  { cells: 32, meter: '4/4', width: 900, rows: [2, 2] },
  { cells: 18, meter: '3/4', width: 550, rows: [1, 1, 1] },
  { cells: 24, meter: '3/4', width: 700, rows: [1, 1, 1] },
  { cells: 24, meter: '6/8', width: 700, rows: [1, 1] },
  { cells: 24, meter: '6/8', width: 900, rows: [2] },
] as const)(
  '$cells cells in $meter at $width px wrap their beats evenly',
  async ({ cells, meter, width, rows }) => {
    const { target } = await fine(cells, meter, width);

    expect(beatsByRow(target)).toEqual(rows);
  },
);

test.each([
  { cells: 12, meter: '4/4' },
  { cells: 24, meter: '4/4' },
  { cells: 32, meter: '4/4' },
  { cells: 18, meter: '3/4' },
] as const)('large text: $cells cells in $meter keep each name whole', async ({ cells, meter }) => {
  document.documentElement.style.fontSize = '200%';

  const { target } = await fine(cells, meter, 360);

  expect(target.scrollWidth).toBeLessThanOrEqual(360 - MARGINS);

  for (const cell of squares(target)) {
    const lines = textLines(cell);

    expect(lines).toHaveLength(1);
    expect(lines[0]?.width).toBeLessThanOrEqual(cell.clientWidth);
  }
});

/** C major, its arpeggio in long notes, with a swing of 62%. */
function swungProps(rate: '1/8' | '1/16' | '1/32' | '1/16T', swing: 50 | 62 = 62, at?: number) {
  const arp = { ...DEFAULT_PARTS.arp, on: true, rate, gate: 'long' as const };
  const studio = studioOf([1], { arp }, { swing });
  const cells = stepCount({ '1/8': 8, '1/16': 16, '1/32': 32, '1/16T': 24 }[rate]);

  return { ...props(studio, at ?? null), part: 'arp' as const, cells, swing };
}

const kinds = (container: Element) => squares(container).map((c) => c.getAttribute('data-kind'));
const marked = (container: Element) =>
  squares(container).findIndex((c) => c.getAttribute('aria-current') === 'step');

test('a long 1/16 arpeggio’s grid has the squares it has without swing', async () => {
  const swung = await render(StepGrid, swungProps('1/16'));
  const straight = await render(StepGrid, swungProps('1/16', 50));

  expect(kinds(swung.container)).toEqual(kinds(straight.container));
});

test('the marked square changes when a swung step’s note sounds', async () => {
  const screen = await render(StepGrid, swungProps('1/16', 62, 1.2));

  expect(marked(screen.container)).toBe(0);
  await screen.rerender(swungProps('1/16', 62, 1.24));
  await expect.poll(() => marked(screen.container)).toBe(1);
});

test.each([
  ['1/16', 'Swing 62%: the even steps play late.'],
  ['1/32', 'Swing 62%: the second half of each eighth note plays late.'],
] as const)('says under a swung %s grid what plays late', async (rate, first) => {
  const screen = await render(StepGrid, swungProps(rate));
  const words = `${first} Enter the notes as shown and set the same swing.`;

  await expect.element(screen.getByText(words, { exact: true })).toBeVisible();
});

test.each([
  ['1/8', 62],
  ['1/16T', 62],
  ['1/16', 50],
] as const)('says nothing under a %s grid at %i%%', async (rate, swing) => {
  const screen = await render(StepGrid, swungProps(rate, swing));

  expect(screen.container.textContent).not.toContain('Swing');
});

test('a chord grid beside a swung arpeggio says nothing and keeps its marked square', async () => {
  const arp = { ...DEFAULT_PARTS.arp, on: true, rate: '1/16' as const };
  const studio = studioOf([1], { arp }, { swing: 62 });
  const screen = await render(StepGrid, { ...props(studio, 1.2), swing: 62 as const });

  expect(screen.container.textContent).not.toContain('Swing');
  expect(marked(screen.container)).toBe(1);
});
