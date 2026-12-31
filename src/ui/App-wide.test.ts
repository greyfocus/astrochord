import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { FASTEST_TEMPO } from '$core/time';

import { LONGEST, memoryStore, renderApp, setup, tapChord, widenLetters } from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

async function mount(width: number, height: number) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  return { s, screen };
}

const pane = (screen: Screen, name: string) => {
  const found = screen.container.querySelector(`[data-pane="${name}"]`);

  if (found === null) throw new Error(`no ${name} pane`);

  return found;
};

test.each([
  [1024, 768],
  [1440, 900],
])('at %i by %i the name and every top bar control stand on one line', async (width, height) => {
  const { screen } = await mount(width, height);
  const bar = screen.getByRole('heading', { level: 1 }).element().closest('header');

  if (bar === null) throw new Error('no top bar');

  const boxes = [...bar.querySelectorAll('h1, select, input, button')].map((each) =>
    each.getBoundingClientRect(),
  );

  expect(boxes).toHaveLength(11);

  for (const box of boxes) {
    expect(box.top).toBeCloseTo(boxes[0]?.top ?? 0, 0);
    expect(box.height).toBeCloseTo(44, 0);
  }

  // In reading order, none touching the next.
  const starts = boxes.map((box) => box.left).slice(1);

  starts.forEach((left, i) => {
    expect(left - (boxes[i]?.right ?? 0)).toBeGreaterThanOrEqual(7);
  });
});

test.each([
  ['the usual', () => undefined],
  ['wide', widenLetters],
])('at 1024, in %s letters, what a failed start says clears the labels', async (_, letters) => {
  await page.viewport(1024, 768);
  letters();

  const connectAudio = () => Promise.reject(new Error('no audio'));
  const screen = await renderApp({ connectAudio, store: memoryStore(LONGEST) });

  await expect.element(screen.getByText(`${String(FASTEST_TEMPO)} BPM`)).toBeVisible();
  await tapChord(screen, 'Cm · i');

  const message = screen.getByText(/^Sound couldn't start/);

  await expect.element(message).toBeVisible();

  const box = message.element().getBoundingClientRect();
  const label = screen.getByText('Swing', { exact: true }).element();
  const range = document.createRange();
  const play = screen.getByRole('button', { name: 'Play' }).element().getBoundingClientRect();
  const bar = label.closest('.top')?.getBoundingClientRect();

  range.selectNodeContents(label);
  expect(box.left).toBeGreaterThan(range.getBoundingClientRect().right);
  expect(box.bottom).toBeLessThanOrEqual(play.top);
  expect(box.top).toBeGreaterThan(bar?.top ?? Infinity);
});

test.each([
  [1024, 768],
  [1440, 900],
])('at %i by %i the panes are apart, New idea level with their headings', async (width, height) => {
  const { screen } = await mount(width, height);

  const middle = (element: Element | null) => {
    const box = element?.getBoundingClientRect();

    return ((box?.top ?? NaN) + (box?.bottom ?? NaN)) / 2;
  };

  const heading = (name: string) =>
    middle(screen.getByRole('heading', { name, exact: true }).element());
  // The left pane begins with New idea, on the line the other panes' headings stand on.
  const idea = middle(pane(screen, 'left').querySelector('button'));

  expect(heading('Your progression')).toBeCloseTo(idea, 0);
  expect(heading('Explain my progression')).toBeCloseTo(idea, 0);

  const boxes = ['left', 'middle', 'right'].map((name) =>
    pane(screen, name).getBoundingClientRect(),
  );

  expect((boxes[1]?.left ?? 0) - (boxes[0]?.right ?? 0)).toBeGreaterThanOrEqual(12);
  expect((boxes[2]?.left ?? 0) - (boxes[1]?.right ?? 0)).toBeGreaterThanOrEqual(12);
});

test('wide: ✕ stands on the line of the open card’s heading, clear of its words', async () => {
  const { screen } = await mount(1280, 800);

  await screen.getByRole('button', { name: 'Presets', exact: true }).click();

  const heading = screen.getByRole('heading', { level: 2, name: 'Presets' });

  await expect.element(heading).toBeVisible();

  const close = pane(screen, 'right').querySelector('.close')?.getBoundingClientRect();
  const box = heading.element().getBoundingClientRect();

  expect(close?.top).toBeCloseTo(box.top, 0);
  expect(close?.height).toBeCloseTo(box.height, 0);
});

test('wide: the panel under the stage shows only once it has something in it', async () => {
  const { screen } = await mount(1280, 800);

  expect(getComputedStyle(pane(screen, 'views')).visibility).toBe('hidden');
  await tapChord(screen, 'C · I');
  await expect.element(screen.getByRole('heading', { name: 'Keyboard' })).toBeVisible();
  expect(getComputedStyle(pane(screen, 'views')).visibility).toBe('visible');
});

test('neither the page nor a pane bounces at its ends', async () => {
  const { screen } = await mount(1280, 800);

  expect(getComputedStyle(document.documentElement).overscrollBehaviorY).toBe('none');

  for (const name of ['left', 'middle', 'views', 'right']) {
    expect(getComputedStyle(pane(screen, name)).overscrollBehaviorY).toBe('none');
  }
});

test('another card, or none, starts from the top of the right pane', async () => {
  const { screen } = await mount(1024, 600);
  const right = pane(screen, 'right');

  const scrollDown = async () => {
    await expect.poll(() => right.scrollHeight - right.clientHeight).toBeGreaterThan(100);
    right.scrollTop = 100;
    expect(right.scrollTop).toBe(100);
  };

  for (const name of ['C · I', 'G · V', 'F · IV', 'Am · vi']) await tapChord(screen, name);

  await screen.getByRole('button', { name: 'C · I, chord 1' }).click();
  await scrollDown();
  await screen.getByRole('button', { name: 'G · V, chord 2' }).click();
  await expect.poll(() => right.scrollTop).toBe(0);
  await scrollDown();
  // Not the runner's own click, which scrolls to the button first.
  (screen.getByRole('button', { name: 'Close pane' }).element() as HTMLElement).click();
  await expect.poll(() => right.scrollTop).toBe(0);
});

test('compact: another card starts from the top of the sheet; moving a chord keeps the scroll', async () => {
  const { screen } = await mount(393, 852);

  for (const name of ['C · I', 'G · V', 'F · IV', 'Am · vi']) await tapChord(screen, name);

  await screen.getByRole('button', { name: 'C · I, chord 1' }).click();

  const heading = () => screen.getByRole('heading', { level: 2, name: /Tonic\.|Dominant\./ });

  await expect.element(heading()).toBeVisible();

  const body = heading().element().parentElement as HTMLElement;

  body.scrollTop = 100;
  expect(body.scrollTop).toBe(100);
  // Not the runner's own click, which scrolls to the sticky footer first.
  (screen.getByRole('button', { name: 'Move C · I later' }).element() as HTMLElement).click();
  await expect.element(screen.getByRole('button', { name: 'C · I, chord 2' })).toBeVisible();
  expect(body.scrollTop).toBe(100);
  await screen.getByRole('button', { name: 'F · IV, chord 3' }).click();
  await expect.poll(() => body.scrollTop).toBe(0);
});
