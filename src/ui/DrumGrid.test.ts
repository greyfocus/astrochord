import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { BentDrum } from '$core/drums';
import { position } from '$core/time';
import type { Meter } from '$core/time';
import type { DrumPartSettings } from '$state/parts';
import DrumGrid from './DrumGrid.svelte';
import './Theme.svelte';
import { SEVEN_DRUMS, drumsStudio } from './drum-fixtures';
import { studioOf } from './views-fixtures';
import { DEFAULT_PARTS } from '$state/parts';
import { partCells } from './part-cells';

function props(
  settings: Partial<DrumPartSettings> = {},
  { at = null, meter = '4/4' }: { at?: number | null; meter?: Meter } = {},
) {
  const studio = drumsStudio({ beat: 'boom-bap', ...settings }, meter);

  return {
    sequence: studio.sequence,
    meter,
    cells: partCells('drums', studio.parts, meter),
    position: at === null ? null : position(at),
  };
}

const rows = (container: Element) => [...container.querySelectorAll('[data-drum]')];
const names = (container: Element) =>
  [...container.querySelectorAll('.name')].map((name) => name.textContent.trim());
const cellsOf = (row: Element | undefined) => [...(row?.querySelectorAll('.cell') ?? [])];
const strengths = (row: Element | undefined) =>
  cellsOf(row).flatMap((cell, i) => {
    const strength = cell.getAttribute('data-strength');

    return strength === null ? [] : [`${String(i + 1)} ${strength}`];
  });

test('has a row for each drum that plays, with its name and key, from the top', async () => {
  const { container } = await render(DrumGrid, props());

  expect(rows(container).map((row) => row.getAttribute('data-drum'))).toEqual([
    'closed',
    'snare',
    'kick',
  ]);
  expect(names(container)).toEqual(['Closed hat F♯1', 'Snare D1', 'Kick C1']);
  expect(container.querySelector('button')).toBeNull();
});

test('shows each hit in its cell, at its strength, on 16 cells parted at the beats', async () => {
  const { container } = await render(DrumGrid, props());
  const [, snare, kick] = rows(container);

  expect(cellsOf(kick)).toHaveLength(16);
  expect(kick?.querySelectorAll('.beat')).toHaveLength(4);
  expect(strengths(kick)).toEqual(['1 loud', '8 normal', '11 normal']);
  expect(strengths(snare)).toEqual(['5 loud', '10 soft', '13 loud']);
});

test('tells the three strengths apart: full, paler and an outline', async () => {
  const { container } = await render(DrumGrid, props());
  const [, snare, kick] = rows(container);

  const look = (cell: Element | undefined) => {
    const { backgroundColor, boxShadow } = getComputedStyle(cell as Element);

    return { backgroundColor, boxShadow };
  };

  const [loud, normal, soft, empty] = [
    look(cellsOf(kick)[0]),
    look(cellsOf(kick)[7]),
    look(cellsOf(snare)[9]),
    look(cellsOf(kick)[1]),
  ];

  expect(new Set([loud, normal, empty].map((l) => l.backgroundColor)).size).toBe(3);
  expect(soft.backgroundColor).toBe(empty.backgroundColor);
  expect(soft.boxShadow).not.toBe('none');
  expect(empty.boxShadow).toBe('none');
});

test('shows the cells an open hat rings on through, which no list names', async () => {
  const screen = await render(DrumGrid, props({ beat: 'two-step' }));
  const [open, ...others] = rows(screen.container);
  const held = (row: Element | undefined) =>
    cellsOf(row).flatMap((cell, i) => (cell.hasAttribute('data-held') ? [i + 1] : []));
  const look = (at: number) => getComputedStyle(cellsOf(open)[at] as Element).backgroundColor;

  // The last hat of the bar, on the third sixteenth of beat 4: it rings to the bar's end.
  expect(strengths(open)).toEqual(['15 normal']);
  expect(held(open)).toEqual([16]);
  expect(others.flatMap(held)).toEqual([]);
  expect(new Set([look(13), look(14), look(15)]).size).toBe(3);
  expect(screen.getByRole('listitem').elements()[0]?.textContent).toBe('Open hat, A♯1: 15');
});

test('gives a triplet beat its 12 cells', async () => {
  const { container } = await render(DrumGrid, props({ beat: 'shuffle' }));
  const [first] = rows(container);

  expect(cellsOf(first)).toHaveLength(12);
  expect(first?.querySelectorAll('.beat')).toHaveLength(4);
});

test('parts a bar of 6/8 into its two beats of six cells, with their strengths', async () => {
  const { container } = await render(DrumGrid, props({}, { meter: '6/8' }));
  const [closed, snare, kick] = rows(container);
  const beats = [...(closed?.querySelectorAll('.beat') ?? [])];

  expect(beats.map((beat) => beat.querySelectorAll('.cell').length)).toEqual([6, 6]);
  expect(cellsOf(kick)).toHaveLength(12);
  expect(strengths(kick)).toEqual(['1 loud', '6 normal', '9 normal']);
  expect(strengths(snare)).toEqual(['7 loud', '10 soft']);
});

test('holds a bent open hat through cells of a triplet bar, not through its steps', async () => {
  const bent: BentDrum[] = [{ drum: 'open', hits: 2, rotate: 0 }];
  const { container } = await render(DrumGrid, props({ beat: 'shuffle', bent }));
  const [open, closed] = rows(container);
  const held = (row: Element | undefined) =>
    cellsOf(row).flatMap((cell, i) => (cell.hasAttribute('data-held') ? [i + 1] : []));

  expect(cellsOf(open)).toHaveLength(12);
  // It rings to the next closed hat, two cells on, and takes the place of the one it meets.
  expect(strengths(open)).toEqual(['1 loud', '7 loud']);
  expect(held(open)).toEqual([2, 8]);
  expect(strengths(closed)).toEqual([
    '3 soft',
    '4 normal',
    '6 soft',
    '9 soft',
    '10 normal',
    '12 soft',
  ]);
  expect(held(closed)).toEqual([]);
});

test('sets the beats further apart than the cells within one', async () => {
  const { container } = await render(DrumGrid, props());
  const boxes = cellsOf(rows(container)[0]).map((cell) => cell.getBoundingClientRect());
  const gapAfter = (i: number) => (boxes[i + 1]?.left ?? 0) - (boxes[i]?.right ?? 0);

  expect(gapAfter(3)).toBeGreaterThan(2 * gapAfter(0));
});

test('says each drum’s hits as a list for screen readers', async () => {
  const screen = await render(DrumGrid, props());
  const items = screen.getByRole('listitem').elements();

  expect(items.map((item) => item.textContent)).toEqual([
    'Closed hat, F♯1: 1, 3, 5, 7, 9, 11, 13, 15',
    'Snare, D1: 5 loud, 10 soft, 13 loud',
    'Kick, C1: 1 loud, 8, 11',
  ]);
});

test('marks the cell that sounds in every row, in whichever bar', async () => {
  const marked = (container: Element) =>
    rows(container).map((row) =>
      cellsOf(row).findIndex((cell) => cell.getAttribute('aria-current') === 'step'),
    );
  const stopped = await render(DrumGrid, props());

  expect(marked(stopped.container)).toEqual([-1, -1, -1]);

  await stopped.rerender(props({}, { at: 16 + 5 }));

  expect(marked(stopped.container)).toEqual([5, 5, 5]);

  for (const cell of stopped.container.querySelectorAll('[aria-current="step"]')) {
    const { outlineStyle, outlineWidth } = getComputedStyle(cell);

    expect([outlineStyle, outlineWidth]).toEqual(['solid', '2px']);
  }
});

test('says so when no drum plays', async () => {
  const none: BentDrum[] = (['closed', 'snare', 'kick'] as const).map((drum) => ({
    drum,
    hits: 0,
    rotate: 0,
  }));
  const screen = await render(DrumGrid, props({ bent: none }));

  await expect.element(screen.getByText('No drum plays.')).toBeVisible();
  expect(screen.container.querySelector('figure')).toBeNull();
});

test('fits seven rows of 16 cells and their names at 320 px, with nothing to scroll', async () => {
  await page.viewport(320, 640);

  const screen = await render(DrumGrid, props({ bent: SEVEN_DRUMS }));
  const figure = screen.container.querySelector('figure') as HTMLElement;

  // As wide as the sheet leaves it on such a phone.
  screen.container.style.width = '288px';

  expect(rows(figure)).toHaveLength(7);
  await expect.poll(() => figure.scrollWidth - figure.clientWidth).toBe(0);

  const box = figure.getBoundingClientRect();

  for (const part of figure.querySelectorAll('.name, .cell')) {
    const { left, right, width } = part.getBoundingClientRect();

    expect(width).toBeGreaterThanOrEqual(8);
    expect(left).toBeGreaterThanOrEqual(box.left);
    expect(right).toBeLessThanOrEqual(box.right);
  }

  for (const name of figure.querySelectorAll('.name span')) {
    expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth + 1);
  }

  await page.viewport(1280, 720);
});

/** Boom bap with a swing of 62%. */
function swung(at: number | null = null, beat: 'boom-bap' | 'shuffle' = 'boom-bap') {
  const drums = { ...DEFAULT_PARTS.drums, on: true, beat };
  const studio = studioOf([1], { drums }, { swing: 62 });

  return {
    sequence: studio.sequence,
    meter: '4/4' as const,
    cells: partCells('drums', studio.parts, '4/4'),
    position: at === null ? null : position(at),
    swing: 62 as const,
  };
}

test('a swung beat keeps its squares, with the words under them', async () => {
  const screen = await render(DrumGrid, swung());
  const straight = await render(DrumGrid, props());
  const words = 'Swing 62%: the even steps play late. Enter the notes as shown';

  expect(rows(screen.container).map(strengths)).toEqual(rows(straight.container).map(strengths));
  await expect.element(screen.getByText(words, { exact: false })).toBeVisible();
});

test('the marked cell changes when a swung step’s hits sound', async () => {
  const screen = await render(DrumGrid, swung(1.2));
  const marked = () =>
    cellsOf(rows(screen.container)[0]).findIndex((cell) => cell.ariaCurrent === 'step');

  expect(marked()).toBe(0);
  await screen.rerender(swung(1.24));
  await expect.poll(marked).toBe(1);
});

test('a beat in triplets has no words', async () => {
  const { container } = await render(DrumGrid, swung(null, 'shuffle'));

  expect(container.textContent).not.toContain('Swing');
});

test('a beat in triplets has no words beside a swung arpeggio', async () => {
  const drums = { ...DEFAULT_PARTS.drums, on: true, beat: 'shuffle' as const };
  const arp = { ...DEFAULT_PARTS.arp, on: true, rate: '1/16' as const };
  const studio = studioOf([1], { drums, arp }, { swing: 62 });
  const { container } = await render(DrumGrid, {
    sequence: studio.sequence,
    meter: '4/4' as const,
    cells: partCells('drums', studio.parts, '4/4'),
    position: null,
    swing: 62 as const,
  });

  expect(container.textContent).not.toContain('Swing');
});
