// The drums' lane: a row for each drum that plays.
import { expect, test } from 'vitest';
import { DRUMS, drumOf } from '$core/drums';
import './Theme.svelte';
import { SEVEN_DRUMS, drumsStudio } from './drum-fixtures';
import { drumMarks } from './drum-marks-fixtures';
import type { DrumMark } from './drum-marks-fixtures';
import { mount, props } from './lane-fixtures';
import { studioOf } from './views-fixtures';
import { DEFAULT_PARTS } from '$state/parts';

const viewBoxOf = (container: Element) =>
  (container.querySelector('svg')?.getAttribute('viewBox') ?? '').split(' ').map(Number);
const rowsOf = (container: Element) => viewBoxOf(container)[3];

/** The row a mark's middle is in, counted from the top. */
const rowOf = ({ y, height }: DrumMark) => Math.floor(y + height / 2);

const boomBap = () => drumsStudio({ beat: 'boom-bap' });

const hitsOf = (studio: ReturnType<typeof drumsStudio>) =>
  studio.sequence.events.filter((e) => e.part === 'drums');

test('draws a row for each drum that plays, evenly over its height', async () => {
  const studio = boomBap();
  const { container } = await mount(props('drums', studio));
  const rows = ['closed', 'snare', 'kick'] as const;

  expect(rowsOf(container)).toBe(rows.length);

  // A mark for every hit, where it starts, on its drum's row.
  const drawn = drumMarks(container).map(
    (mark) => `${String(mark.x)} ${String(rows[rowOf(mark)])}`,
  );
  const wanted = hitsOf(studio).map((e) => `${String(e.start)} ${String(drumOf(e.pitch))}`);

  expect(drawn.sort()).toEqual(wanted.sort());
});

test('draws a loud hit full, a normal one paler and a soft one smaller', async () => {
  const { container } = await mount(props('drums', boomBap()));

  const look = (strength: string) => {
    const path = container.querySelector(`path[data-strength="${strength}"]`) as Element;
    const mark = drumMarks(container).find((each) => each.strength === strength) as DrumMark;

    return { height: mark.height, opacity: Number(getComputedStyle(path).opacity) };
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
  /** A mark's size in pixels, the drawing being stretched over its box. */
  const sized = ({ width, height }: DrumMark) => ({
    width: (width * svg.getBoundingClientRect().width) / (viewBoxOf(container)[2] ?? 0),
    height: height * row(),
  });

  await expect.poll(row).toBeCloseTo(4, 0);
  await expect
    .poll(() => Math.min(...drumMarks(container).map((mark) => sized(mark).width)))
    .toBeGreaterThanOrEqual(0.99);

  expect(drumMarks(container)).toHaveLength(hitsOf(studio).length);

  for (const mark of drumMarks(container)) {
    expect(mark.y).toBeGreaterThanOrEqual(rowOf(mark));
    expect(mark.y + mark.height).toBeLessThanOrEqual(rowOf(mark) + 1);
    expect(sized(mark).height).toBeGreaterThanOrEqual(1);
  }
});

test('draws a long loop’s drums as a handful of elements', async () => {
  const studio = studioOf(
    Array.from({ length: 16 }, () => 1),
    { drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'funk' } },
  );
  const { container } = await mount(props('drums', studio));
  const svg = container.querySelector('svg') as SVGElement;
  const hits = hitsOf(studio).length;

  expect(hits).toBeGreaterThan(200);
  expect(drumMarks(container)).toHaveLength(hits);
  // One for each strength, and no other element for a hit.
  expect(svg.querySelectorAll(':not(line)')).toHaveLength(3);
});

test('off, it says how to add the drums', async () => {
  const screen = await mount({ ...props('drums', drumsStudio({ on: false })), on: false });

  await expect.element(screen.getByText('Off · tap to add drums')).toBeVisible();
  expect(drumMarks(screen.container)).toHaveLength(0);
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
  expect(drumMarks(screen.container)).toHaveLength(0);
});
