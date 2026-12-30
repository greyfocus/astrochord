// The drums' lane: a row for each drum that plays.
import { expect, test } from 'vitest';
import { DRUMS, DRUM_KEYS } from '$core/drums';
import './Theme.svelte';
import { SEVEN_DRUMS, drumsStudio } from './drum-fixtures';
import { mount, props } from './lane-fixtures';

const marks = (container: Element) => [...container.querySelectorAll('rect[data-part]')];
const numberOf = (mark: Element, name: string) => Number(mark.getAttribute(name));
const rowsOf = (container: Element) =>
  Number(container.querySelector('svg')?.getAttribute('viewBox')?.split(' ')[3]);

/** The row a mark's middle is in, counted from the top. */
const rowOf = (mark: Element) => Math.floor(numberOf(mark, 'y') + numberOf(mark, 'height') / 2);

const boomBap = () => drumsStudio({ beat: 'boom-bap' });

test('draws a row for each drum that plays, evenly over its height', async () => {
  const studio = boomBap();
  const { container } = await mount(props('drums', studio));
  const rows = ['closed', 'snare', 'kick'] as const;

  expect(rowsOf(container)).toBe(rows.length);

  for (const mark of marks(container)) {
    const drum = rows[rowOf(mark)];

    expect(numberOf(mark, 'data-pitch')).toBe(drum && DRUM_KEYS[drum]);
  }

  expect(marks(container)).toHaveLength(
    studio.sequence.events.filter((e) => e.part === 'drums').length,
  );
});

test('draws a loud hit full, a normal one paler and a soft one smaller', async () => {
  const { container } = await mount(props('drums', boomBap()));

  const look = (strength: string) => {
    const mark = container.querySelector(`rect[data-strength="${strength}"]`) as Element;

    return { height: numberOf(mark, 'height'), opacity: Number(getComputedStyle(mark).opacity) };
  };

  const [loud, normal, soft] = [look('loud'), look('normal'), look('soft')];

  expect(loud.opacity).toBe(1);
  expect(normal.opacity).toBeLessThan(loud.opacity);
  expect(normal.height).toBe(loud.height);
  // Small enough to be told from it in a lane of a few pixels a row.
  expect(soft.height / normal.height).toBeLessThanOrEqual(0.6);
});

test('keeps seven rows apart at 320 px, each mark in its own and at least a pixel', async () => {
  const studio = drumsStudio({ beat: 'boom-bap', bent: SEVEN_DRUMS });
  const screen = await mount(props('drums', studio));
  const { container } = screen;

  container.style.width = '304px';
  container.style.setProperty('--lane-height', '1.75rem');

  expect(rowsOf(container)).toBe(DRUMS.length);

  const svg = container.querySelector('svg') as SVGElement;
  const row = () => svg.getBoundingClientRect().height / DRUMS.length;

  await expect.poll(row).toBeCloseTo(4, 0);

  for (const mark of marks(container)) {
    const { height, width } = mark.getBoundingClientRect();

    expect(numberOf(mark, 'y')).toBeGreaterThanOrEqual(rowOf(mark));
    expect(numberOf(mark, 'y') + numberOf(mark, 'height')).toBeLessThanOrEqual(rowOf(mark) + 1);
    expect(height).toBeGreaterThanOrEqual(1);
    expect(width).toBeGreaterThanOrEqual(0.99);
  }
});

test('off, it says how to add the drums', async () => {
  const screen = await mount({ ...props('drums', drumsStudio({ on: false })), on: false });

  await expect.element(screen.getByText('Off · tap to add drums')).toBeVisible();
  expect(marks(screen.container)).toHaveLength(0);
});

test('with no chords it says where they will be heard', async () => {
  const studio = drumsStudio();
  const screen = await mount({ ...props('drums', studio), bars: 0 });

  await expect.element(screen.getByText('Add chords to hear them here.')).toBeVisible();
});

test('on with every drum at None, it says no drum plays', async () => {
  const bent = (['closed', 'snare', 'kick'] as const).map((drum) => ({ drum, hits: 0, rotate: 0 }));
  const screen = await mount(props('drums', drumsStudio({ bent })));

  await expect.element(screen.getByText('No drum plays.')).toBeVisible();
  expect(marks(screen.container)).toHaveLength(0);
});
