import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import type { PrintNote, PrintPart, PrintRoll as Roll } from '$core/print';
import { velocity } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { midi } from '$core/theory';
import type { Midi } from '$core/theory';
import { position, stepCount } from '$core/time';

import { BALLAD, TALLEST, THREE_PARTS, hashOf, printPage } from './print-fixtures';
import PrintRoll from './PrintRoll.svelte';

/** A4's width inside margins of 10mm, in CSS pixels: 190mm. */
const A4_WIDTH = (190 / 25.4) * 96;
const PIXELS_PER_POINT = 96 / 72;
const LEAST_POINTS = 7;
const TALLEST_ROWS = 50;
/** Chromium lays a printed page out a little wider than it is, and cuts what runs over. */
const PRINT_OVERRUN = 2;

const rolls = (name: string) =>
  [...document.querySelectorAll<SVGSVGElement>('svg[role="img"]')].filter((svg) =>
    svg.getAttribute('aria-label')?.startsWith(name),
  );

test('the tallest roll has 50 rows and stays under 165mm at A4’s width', async () => {
  await page.viewport(Math.ceil(A4_WIDTH) + 32, 900);
  await printPage(hashOf(TALLEST));

  const [arp] = rolls('Arp');
  const { height: viewHeight } = (arp as SVGSVGElement).viewBox.baseVal;

  expect(viewHeight).toBe(24 + TALLEST_ROWS * 8);

  const { width, height } = (arp as SVGSVGElement).getBoundingClientRect();

  expect(width).toBeCloseTo(A4_WIDTH, -1);
  expect(height).toBeLessThanOrEqual((165 / 25.4) * 96);
  await page.viewport(414, 896);
});

test('every text is at least 7 points at A4’s width', async () => {
  await page.viewport(Math.ceil(A4_WIDTH) + 32, 900);
  await printPage(hashOf(TALLEST));

  for (const svg of rolls('')) {
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;

    for (const text of svg.querySelectorAll('text, tspan')) {
      const size = parseFloat(getComputedStyle(text).fontSize);

      expect((size * scale) / PIXELS_PER_POINT).toBeGreaterThanOrEqual(LEAST_POINTS);
    }
  }

  await page.viewport(414, 896);
});

test('a bar’s title ends before the next bar’s, and a key name fits at the left', async () => {
  await printPage(hashOf(TALLEST));

  for (const svg of rolls('')) {
    const titles = [...svg.querySelectorAll<SVGTextElement>('.title')].map((t) => t.getBBox());

    for (const [index, box] of titles.entries()) {
      const next = titles[index + 1];

      if (next) expect(box.x + box.width).toBeLessThan(next.x);
    }

    for (const key of svg.querySelectorAll<SVGTextElement>('.key')) {
      expect(key.getBBox().x).toBeGreaterThanOrEqual(0);
    }
  }
});

test('black rows are shaded, and every note is a row high less its insets and seen', async () => {
  await printPage(hashOf(THREE_PARTS));

  const [arp] = rolls('Arp');
  const shaded = [...(arp as Element).querySelectorAll('[data-black]')].map((row) =>
    Number(row.getAttribute('data-black')),
  );

  expect(shaded.length).toBeGreaterThan(0);
  expect(shaded.every((pitch) => [1, 3, 6, 8, 10].includes(pitch % 12))).toBe(true);

  for (const note of document.querySelectorAll('[data-note]')) {
    expect(Number(note.getAttribute('height'))).toBe(6.5);
    expect(Number(note.getAttribute('width'))).toBeGreaterThanOrEqual(0.75);
  }
});

test('a break shows where a note runs into another of its pitch, and only there', async () => {
  await printPage(hashOf(TALLEST));

  for (const svg of rolls('')) {
    const notes = [...svg.querySelectorAll('[data-note]')].map((note) => ({
      pitch: note.getAttribute('data-pitch'),
      x: Number(note.getAttribute('x')),
      end: Number(note.getAttribute('x')) + Number(note.getAttribute('width')),
    }));
    const touched = notes.filter((note) =>
      notes.some(
        (other) =>
          other.pitch === note.pitch && other.x < note.x - 0.001 && other.end >= note.x - 0.001,
      ),
    );

    expect(svg.querySelectorAll('rect.break').length).toBe(touched.length);
  }
});

test.each([
  ['a strummed ballad', BALLAD],
  ['the tallest loop', TALLEST],
])('every line, with its stroke, is inside the drawing: %s', async (_, content) => {
  await printPage(hashOf(content));

  for (const svg of rolls('')) {
    const { width, height } = svg.viewBox.baseVal;

    for (const line of svg.querySelectorAll('line')) {
      const half = parseFloat(getComputedStyle(line).strokeWidth) / 2;
      const at = (name: string) => Number(line.getAttribute(name));
      const [across, along] = at('x1') === at('x2') ? [half, 0] : [0, half];

      expect(Math.max(at('x1'), at('x2')) + across).toBeLessThanOrEqual(width - PRINT_OVERRUN);
      expect(Math.min(at('x1'), at('x2')) - across).toBeGreaterThanOrEqual(0);
      expect(Math.max(at('y1'), at('y2')) + along).toBeLessThanOrEqual(height);
    }
  }
});

const piece = (
  span: { readonly from: number; readonly to: number },
  cuts: { readonly cutStart: boolean; readonly cutEnd: boolean },
): PrintNote => ({
  pitch: midi(60),
  from: position(span.from),
  to: position(span.to),
  velocity: velocity(1),
  ...cuts,
});

/** One roll of one bar with these notes, on these rows. */
async function drawn(
  notes: readonly PrintNote[],
  rows: readonly Midi[] = [midi(61), midi(60), midi(59)],
) {
  const roll: Roll = { part: 'chords', notes, grid: [{ at: position(0), line: 'bar' }] };
  const shared: PrintPart = {
    rows,
    names: new Map(),
    paces: [],
    swing: NO_SWING,
  };
  const screen = await render(PrintRoll, {
    roll,
    shared,
    width: stepCount(64),
    bars: [0],
    titles: ['1 · C'],
    detail: '',
    texts: [],
  });
  const all = (selector: string) => [...screen.container.querySelectorAll(selector)];
  const boxes = (selector: string) =>
    all(selector).map((element) => (element as SVGGraphicsElement).getBBox()) as [DOMRect, DOMRect];

  return { all, boxes };
}

test('a cut end is notched in from that end, and a whole one is not', async () => {
  const { all, boxes } = await drawn([
    piece({ from: 0, to: 8 }, { cutStart: true, cutEnd: false }),
    piece({ from: 56, to: 64 }, { cutStart: false, cutEnd: true }),
  ]);
  const [first, last] = boxes('[data-note]');
  const [start, end] = boxes('[data-cut]');

  expect(all('[data-cut]').map((cut) => cut.getAttribute('data-cut'))).toEqual(['start', 'end']);
  expect(start.x).toBeCloseTo(first.x);
  expect(end.x + end.width).toBeCloseTo(last.x + last.width);
  expect(start.height).toBeCloseTo(first.height);
});

test('the shortest piece, cut at both ends, is not notched away', async () => {
  const { boxes } = await drawn([piece({ from: 0, to: 0.01 }, { cutStart: true, cutEnd: true })]);
  const [note] = boxes('[data-note]');
  const notches = boxes('[data-cut]');

  expect(notches).toHaveLength(2);

  for (const notch of notches) expect(notch.width).toBeLessThan(note.width / 2);
});

test('puts a note on the row where its key stands in the list, whatever keys the list holds', async () => {
  // As a drum roll's rows stand: by drum, not by pitch. The note's row is the second.
  const note = {
    ...piece({ from: 0, to: 4 }, { cutStart: false, cutEnd: false }),
    pitch: midi(38),
  };
  const { boxes } = await drawn([note], [midi(37), midi(38), midi(36)]);
  const [head, row, inset] = [24, 8, 0.75];

  expect(boxes('[data-note]')[0].y).toBeCloseTo(head + row + inset);
});
