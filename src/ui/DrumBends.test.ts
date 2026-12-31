import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';

import { partBar } from '$core/drums';
import type { BentDrum } from '$core/drums';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';

import { widenLetters } from './app-fixtures';
import DrumBends from './DrumBends.svelte';

function props(bent: readonly BentDrum[] = [], meter: Meter = '4/4') {
  const settings = { ...DEFAULT_PARTS.drums, bent };

  return { bent, cells: partBar(settings, meter).cells, onchange: vi.fn() };
}

type Screen = Awaited<ReturnType<typeof render>>;

const line = (screen: Screen, drum: string) =>
  screen.getByRole('group', { name: drum, exact: true });
const hits = (screen: Screen, drum: string) =>
  line(screen, drum).getByRole('combobox', { name: 'Hits' });
const rotate = (screen: Screen, drum: string) =>
  line(screen, drum).getByRole('combobox', { name: 'Rotate' });
const options = (select: { element: () => Element }) =>
  Array.from((select.element() as HTMLSelectElement).options, (option) => option.text);

test('a line for each drum, Kick first, with its hints', async () => {
  const screen = await render(DrumBends, props());
  const groups = screen.getByRole('group').elements();

  expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
    'Kick',
    'Snare',
    'Rim',
    'Clap',
    'Closed hat',
    'Open hat',
    'Ride',
  ]);
  await expect
    .element(
      screen.getByText(
        'Hits: spreads this many hits evenly over the bar, in place of the beat’s own.',
      ),
    )
    .toBeVisible();
  await expect
    .element(screen.getByText('Rotate: moves them later by this many steps.'))
    .toBeVisible();
});

test('Hits offers the beat, None and each count of the bar’s cells', async () => {
  const screen = await render(DrumBends, props([], '3/4'));
  const offered = options(hits(screen, 'Kick'));

  expect(offered.slice(0, 3)).toEqual(['As the beat', 'None', '1 of 12']);
  expect(offered.at(-1)).toBe('12 of 12');
  expect(offered).toHaveLength(14);
  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue('As the beat');
});

test.each([
  ['As the beat', [], false],
  ['None', [{ drum: 'kick', hits: 0, rotate: 0 }], false],
  ['1 of 16', [{ drum: 'kick', hits: 1, rotate: 0 }], true],
  ['15 of 16', [{ drum: 'kick', hits: 15, rotate: 0 }], true],
  ['16 of 16', [{ drum: 'kick', hits: 16, rotate: 0 }], false],
] as const)('at %s, Rotate shows only where it moves something', async (shown, bent, moves) => {
  const screen = await render(DrumBends, props(bent));

  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue(shown);
  expect(rotate(screen, 'Kick').elements()).toHaveLength(moves ? 1 : 0);
});

test('Rotate runs from 0 to the last cell', async () => {
  const screen = await render(DrumBends, props([{ drum: 'kick', hits: 5, rotate: 2 }]));
  const offered = options(rotate(screen, 'Kick'));

  expect(offered[0]).toBe('0');
  expect(offered.at(-1)).toBe('15');
  await expect.element(rotate(screen, 'Kick')).toHaveDisplayValue('2');
});

test('values kept from a longer bar show as they are played', async () => {
  const bent = [
    { drum: 'kick', hits: 16, rotate: 0 },
    { drum: 'snare', hits: 5, rotate: 14 },
  ] as const;
  const screen = await render(DrumBends, props(bent, '3/4'));

  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue('12 of 12');
  await expect.element(rotate(screen, 'Snare')).toHaveDisplayValue('2');
});

test('a choice calls back with the whole list, Kick first', async () => {
  const given = props([{ drum: 'ride', hits: 4, rotate: 1 }]);
  const screen = await render(DrumBends, given);

  await hits(screen, 'Kick').selectOptions('5 of 16');
  expect(given.onchange).toHaveBeenLastCalledWith([
    { drum: 'kick', hits: 5, rotate: 0 },
    { drum: 'ride', hits: 4, rotate: 1 },
  ]);
  await hits(screen, 'Ride').selectOptions('None');
  expect(given.onchange).toHaveBeenLastCalledWith([{ drum: 'ride', hits: 0, rotate: 1 }]);
  await rotate(screen, 'Ride').selectOptions('3');
  expect(given.onchange).toHaveBeenLastCalledWith([{ drum: 'ride', hits: 4, rotate: 3 }]);
  await hits(screen, 'Ride').selectOptions('As the beat');
  expect(given.onchange).toHaveBeenLastCalledWith([]);
});

test('the lines fit 320 px with Rotate in each, in wide letters', async () => {
  widenLetters();
  await page.viewport(320, 700);

  const bent = (['kick', 'snare', 'closed'] as const).map((drum) => ({ drum, hits: 5, rotate: 2 }));
  const screen = await render(DrumBends, props(bent));
  const { container } = screen;

  expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);

  for (const select of screen.getByRole('combobox').elements()) {
    const { right, width } = select.getBoundingClientRect();

    expect(right).toBeLessThanOrEqual(320);
    expect(width).toBeGreaterThanOrEqual(44);
  }

  await page.viewport(414, 896);
});

/** What the sheet of a phone 320 px wide leaves inside it. */
const SHEET_WIDTH = 281;

/** The room a select has for its words, and what the chosen option's words take. */
function wordsAndRoom(select: HTMLSelectElement) {
  const style = getComputedStyle(select);
  const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;

  context.font = `${style.fontSize} ${style.fontFamily}`;

  const words = context.measureText(select.selectedOptions[0]?.text ?? '').width;
  const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

  return { words, room };
}

test.each([
  [320, 1.25],
  [390, 1.5],
  [390, 2],
])('at %d px with text %d times as large, every choice can be read', async (width, times) => {
  widenLetters();
  await page.viewport(width, 700);

  const root = document.documentElement;
  const screen = await render(DrumBends, props([{ drum: 'clap', hits: 11, rotate: 15 }]));
  const { container } = screen;

  root.style.fontSize = `${String(times * 100)}%`;
  container.style.width = `${String(width - (320 - SHEET_WIDTH))}px`;

  try {
    for (const select of screen.getByRole('combobox').elements()) {
      const { words, room } = wordsAndRoom(select as HTMLSelectElement);

      expect(words).toBeLessThanOrEqual(room);
      expect(select.getBoundingClientRect().right).toBeLessThanOrEqual(
        container.getBoundingClientRect().right,
      );
    }

    const boxes = ['Hits', 'Rotate'].map((name) =>
      line(screen, 'Clap').getByText(name, { exact: true }).element().getBoundingClientRect(),
    );

    // Named in the open, now that no column's heading stands over them.
    for (const box of boxes) expect(box.width).toBeGreaterThan(10);
  } finally {
    root.style.removeProperty('font-size');
    await page.viewport(414, 896);
  }
});

test('at 320 px no choice is cut off, in wide letters', async () => {
  widenLetters();
  await page.viewport(320, 700);

  const screen = await render(DrumBends, props([{ drum: 'clap', hits: 16, rotate: 0 }]));
  const bent = await render(DrumBends, props([{ drum: 'clap', hits: 11, rotate: 15 }]));
  const selects = [screen, bent].flatMap((each) => each.getByRole('combobox').elements());

  for (const each of [screen, bent]) each.container.style.width = `${String(SHEET_WIDTH)}px`;

  for (const select of selects) {
    const { words, room } = wordsAndRoom(select as HTMLSelectElement);

    expect(words).toBeLessThanOrEqual(room);
  }

  await page.viewport(414, 896);
});
