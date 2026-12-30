// The large roll of the drums: a row for each drum that plays, named where the keys are.
import { expect, test } from 'vitest';
import { stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { DrumPartSettings } from '$state/parts';
import { box, mount, NEAR } from './roll-fixtures';
import type { Setup } from './roll-fixtures';
import './Theme.svelte';

function drums(settings: Partial<DrumPartSettings> = {}, setup: Setup = {}) {
  return mount({
    part: 'drums',
    parts: { drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'boom-bap', ...settings } },
    ...setup,
  });
}

const textOf = (element: Element) => element.textContent.replaceAll(/\s+/g, ' ').trim();

test('has each drum’s name and key where the keyboard is, one row each, from the top', async () => {
  const { all } = await drums();
  const labels = all('[data-pitch].key');
  const rows = all('[data-row]');

  expect(labels.map(textOf)).toEqual(['Closed hat F♯1', 'Snare D1', 'Kick C1']);

  for (const [index, label] of labels.entries()) {
    const row = rows[index] as HTMLElement;

    expect(Math.abs(box(label).top - box(row).top)).toBeLessThan(NEAR);
    expect(Math.abs(box(label).height - box(row).height)).toBeLessThan(NEAR);
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
  }
});

test('names no hit, and darkens no row', async () => {
  const { all, one } = await drums();

  expect(all('[data-note]').length).toBeGreaterThan(0);
  expect(textOf(one('.notes'))).toBe('');
  expect(new Set(all('[data-row]').map((row) => getComputedStyle(row).backgroundColor)).size).toBe(
    1,
  );
});

test('draws each hit a cell wide, on its drum’s row', async () => {
  const { all, sizes } = await drums();
  const { sw } = sizes();
  const rows = all('[data-row]');

  for (const note of all('[data-note]')) {
    const row = rows.find((each) => each.dataset['row'] === note.dataset['pitch']) as HTMLElement;

    // Less the pixel that parts it from the next, and seen: its slot does not clip it away.
    expect(box(note).width).toBeGreaterThan(sw - 1 - NEAR);
    expect(box(note).width).toBeLessThan(sw);
    expect(box(note.parentElement as Element).width).toBeGreaterThanOrEqual(box(note).width);
    expect(box(note).top).toBeGreaterThanOrEqual(box(row).top);
    expect(box(note).bottom).toBeLessThanOrEqual(box(row).bottom);
  }
});

test('tells the three strengths apart: full, paler and an outline', async () => {
  const { one } = await drums();

  const look = (strength: string) => {
    const note = one(`[data-note][data-strength="${strength}"]`);
    const { backgroundColor, boxShadow } = getComputedStyle(note);

    return { backgroundColor, boxShadow };
  };

  const [loud, normal, soft] = [look('loud'), look('normal'), look('soft')];
  const row = getComputedStyle(one('[data-row]')).backgroundColor;

  expect(new Set([loud.backgroundColor, normal.backgroundColor, row]).size).toBe(3);
  expect(soft.backgroundColor).toBe(row);
  // Its ring, in the colour the loud one is filled with.
  expect(soft.boxShadow).toContain(loud.backgroundColor);
  expect(loud.boxShadow).toBe('none');
});

test('draws the lines of a triplet beat’s own cells', async () => {
  const { all } = await drums({ beat: 'shuffle' }, { cells: stepCount(12) });
  const lines = all('path[data-line]').map((path) => path.getAttribute('d') ?? '');
  const at = lines
    .join('')
    .split('M')
    .slice(1)
    .map((move) => Number(move.split(' ')[0]))
    .sort((a, b) => a - b);

  // Four bars of twelve cells, over 16 steps each.
  expect(at).toHaveLength(48);
  expect(at.slice(0, 4)).toEqual([0, 4 / 3, 8 / 3, 4]);
});
