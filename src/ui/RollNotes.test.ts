import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';

import { midi } from '$core/theory';
import { stepCount } from '$core/time';
import type { Meter } from '$core/time';

import { everyStep } from './roll-fixtures';
import RollNotes from './RollNotes.svelte';
import { everyCell } from './views-fixtures';

function propsOf(cells: number, meter: Meter = '4/4') {
  return {
    part: 'arp' as const,
    sequence: everyCell(cells, meter),
    rows: { low: midi(84), high: midi(96) },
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

test('draws its notes when scrolled past the start, as Safari’s overscroll does', async () => {
  const props = {
    part: 'arp' as const,
    sequence: everyStep(60, 'C'),
    rows: { low: midi(48), high: midi(72) },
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
