import { afterEach, expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

import { NEAR, box, inside } from './roll-fixtures';
import StepLines from './StepLines.svelte';

const LONG = 'Still ringing from the bar before: G♯3 B3 D♯4 F♯4 A♯4.';
const LINES = [null, 'Still ringing from the bar before: G3.', LONG] as const;
const PHONE_WIDTH = 360;

afterEach(async () => {
  await page.viewport(414, 896);
});

const frame = (container: Element) => container.querySelector('.step-lines') as HTMLElement;

/** What a person sees of the lines. */
const shown = (container: Element) => frame(container).innerText.trim();

test('shows the line of the bar shown alone, and nothing where it has none', async () => {
  const screen = await render(StepLines, { props: { lines: LINES, bar: 1 } });

  expect(shown(screen.container)).toBe(LINES[1]);
  await screen.rerender({ bar: 2 });
  expect(shown(screen.container)).toBe(LONG);
  await screen.rerender({ bar: 0 });
  expect(shown(screen.container)).toBe('');
});

test.each([PHONE_WIDTH, 1280])(
  'keeps the room of the longest line in every bar, %i px wide',
  async (width) => {
    await page.viewport(width, 800);

    const screen = await render(StepLines, { props: { lines: LINES, bar: 2 } });
    const height = box(frame(screen.container)).height;
    const long = screen.getByText(LONG).element();

    expect(height).toBeGreaterThan(0);
    expect(inside(long, frame(screen.container))).toBe(true);
    expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth + NEAR);
    expect(box(long).right).toBeLessThanOrEqual(width);

    for (const bar of [0, 1]) {
      await screen.rerender({ bar });
      expect(box(frame(screen.container)).height).toBe(height);
    }
  },
);

test('wraps the longest line at a narrow width', async () => {
  await page.viewport(PHONE_WIDTH, 800);

  const screen = await render(StepLines, { props: { lines: [null, LINES[1]], bar: 1 } });
  const oneLine = box(frame(screen.container)).height;

  await screen.rerender({ lines: LINES, bar: 2 });
  expect(box(frame(screen.container)).height).toBeGreaterThan(oneLine);
});

test('with no lines at all is still one line tall', async () => {
  const screen = await render(StepLines, { props: { lines: [null, null], bar: 0 } });
  const empty = box(frame(screen.container)).height;

  await screen.rerender({ lines: ['A.', null] });
  expect(empty).toBeGreaterThan(0);
  expect(box(frame(screen.container)).height).toBe(empty);
});
