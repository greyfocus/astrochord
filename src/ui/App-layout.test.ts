import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { IN_BAR_2, memoryStore, renderApp, setup, tapChord } from './app-fixtures';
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

const layoutOf = (screen: Screen) => screen.container.querySelector('main')?.dataset['layout'];

const pane = (screen: Screen, name: string) => {
  const found = screen.container.querySelector(`[data-pane="${name}"]`);

  if (found === null) throw new Error(`no ${name} pane`);

  return found;
};

const keyButton = (screen: Screen) => screen.getByRole('button', { name: /▾$/ });

const sheet = (screen: Screen) => screen.getByRole('region', { name: 'Key and tempo' });

test('a wide screen has three panes and the progression card on the right', async () => {
  const { screen } = await mount(1280, 800);

  expect(layoutOf(screen)).toBe('wide');

  for (const name of ['left', 'middle', 'views', 'right']) {
    expect(getComputedStyle(pane(screen, name)).overflowY).toBe('auto');
  }

  await expect.element(screen.getByText('Add chords to see why they work together.')).toBeVisible();
  expect(pane(screen, 'right').textContent).toContain('Add chords to see why');
  expect(screen.getByRole('button', { name: 'Close pane' }).elements()).toHaveLength(0);
  expect(screen.getByRole('button', { name: /▾$/ }).elements()).toHaveLength(0);
});

test.each([
  [1023, 800],
  [834, 1194],
  [393, 852],
])('a %i by %i screen is compact with no sheet', async (width, height) => {
  const { screen } = await mount(width, height);

  expect(layoutOf(screen)).toBe('compact');
  await expect.element(keyButton(screen)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Close sheet' }).elements()).toHaveLength(0);
  expect(screen.getByText('Add chords to see why they work together.').elements()).toHaveLength(0);
});

test('the chord buttons sit below the progression on compact, left of it on wide', async () => {
  const { screen } = await mount(834, 1194);
  const box = (name: string) => pane(screen, name).getBoundingClientRect();

  expect(box('left').top).toBeGreaterThanOrEqual(box('middle').bottom);
  await page.viewport(1280, 800);
  await expect.poll(() => layoutOf(screen)).toBe('wide');
  expect(box('left').right).toBeLessThanOrEqual(box('middle').left);
  expect(box('middle').right).toBeLessThanOrEqual(box('right').left);
});

test('the key sheet survives a rotation, shown inline while wide', async () => {
  const { screen } = await mount(834, 1194);

  await keyButton(screen).click();
  await expect.element(sheet(screen)).toBeVisible();
  await page.viewport(1194, 834);
  await expect.element(sheet(screen)).not.toBeInTheDocument();
  await expect.element(screen.getByRole('combobox', { name: 'Key', exact: true })).toBeVisible();
  expect(pane(screen, 'right').textContent).toContain('Add chords to see why');
  await expect.poll(() => document.activeElement).not.toBe(document.body);
  await page.viewport(834, 1194);
  await expect.element(sheet(screen)).toBeVisible();
  await expect.poll(() => document.activeElement).not.toBe(document.body);
});

test('scrolling under the stage leaves the top bar in view', async () => {
  const { screen } = await mount(1280, 800);

  for (let i = 0; i < 8; i += 1) await tapChord(screen, 'C · I');

  const views = pane(screen, 'views');

  views.scrollTop = views.scrollHeight;
  expect(views.scrollTop).toBeGreaterThan(0);
  expect(window.scrollY).toBe(0);
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeInViewport();
});

test('the wide top bar has Play and the audio status, and there is no play bar', async () => {
  const { screen } = await mount(1280, 800);
  const header = page.elementLocator(screen.container.querySelector('header') as HTMLElement);

  await expect.element(header.getByRole('button', { name: 'Play' })).toBeDisabled();
  await expect.element(header.getByText('Sound starts with your first tap.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play' }).elements()).toHaveLength(1);
  expect(header.element().querySelectorAll('[role="status"]')).toHaveLength(1);
});

test('the compact play bar counts the bars and then names the playing one', async () => {
  const { s, screen } = await mount(414, 896);

  for (const chord of ['C · I', 'Am · vi', 'F · IV', 'G · V']) await tapChord(screen, chord);

  await expect.element(screen.getByText('4 bars')).toBeVisible();
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.at(IN_BAR_2);
  await expect.element(screen.getByText('Bar 2 of 4 · Am')).toBeVisible();
});

test('Space starts and stops the loop, but not without a chord', async () => {
  const { s, screen } = await mount(414, 896);

  await userEvent.keyboard(' ');
  expect(s.connectAudio).not.toHaveBeenCalled();
  await tapChord(screen, 'C · I');
  (document.activeElement as HTMLElement).blur();
  await userEvent.keyboard(' ');
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

  const held = new KeyboardEvent('keydown', { key: ' ', repeat: true, cancelable: true });

  window.dispatchEvent(held);
  expect(held.defaultPrevented).toBe(true);
  expect(s.player.isPlaying()).toBe(true);
  await userEvent.keyboard(' ');
  await expect.element(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(s.player.isPlaying()).toBe(false);
});

test('the compact play bar sticks to the bottom of the screen', async () => {
  const { screen } = await mount(414, 896);
  const bar = screen.getByRole('button', { name: 'Play' }).element().closest('.bottom');

  if (bar === null) throw new Error('no play bar');

  expect(getComputedStyle(bar).position).toBe('sticky');
  expect(getComputedStyle(bar).bottom).toBe('0px');
});

test('the wide top bar is one row at 1024 pixels, the scale hint under it', async () => {
  const { screen } = await mount(1024, 768);
  const top = (name: Element) => name.getBoundingClientRect().top;
  const play = screen.getByRole('button', { name: 'Play' }).element();
  const meter = screen.getByRole('button', { name: '4/4' }).element();
  const hint = screen.getByText('Major: bright and settled.').element();

  expect(top(play)).toBeLessThan(meter.getBoundingClientRect().bottom);
  expect(top(hint)).toBeGreaterThanOrEqual(meter.getBoundingClientRect().bottom);
});

test.each([
  [1024, 768],
  [1280, 800],
])('at %i by %i the panes do not move as the status and hint change', async (width, height) => {
  await page.viewport(width, height);

  const connectAudio = () => Promise.reject(new Error('no audio'));
  const screen = await renderApp({ connectAudio, store: memoryStore() });
  const top = () => pane(screen, 'middle').getBoundingClientRect().top;
  const empty = top();

  await tapChord(screen, 'C · I');
  await expect.element(screen.getByText(/^Sound couldn't start/)).toBeVisible();
  expect(top()).toBe(empty);
  await screen.getByRole('button', { name: 'Clear', exact: true }).first().click();
  await expect.element(screen.getByText('Add a chord to play.')).toBeVisible();
  expect(top()).toBe(empty);
});

test.each([
  [1024, 768],
  [1280, 800],
])('at %i by %i the first chord does not move the page', async (width, height) => {
  const { screen } = await mount(width, height);
  const top = () => pane(screen, 'middle').getBoundingClientRect().top;
  const empty = top();

  await tapChord(screen, 'C · I');
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  expect(top()).toBe(empty);
});

test('large text leaves the wide middle pane room', async () => {
  document.documentElement.style.fontSize = '24px';

  try {
    const { screen } = await mount(1024, 768);

    expect(pane(screen, 'middle').getBoundingClientRect().width).toBeGreaterThanOrEqual(250);
  } finally {
    document.documentElement.style.fontSize = '';
  }
});

test('the wide tempo buttons are level with the controls beside them', async () => {
  const { screen } = await mount(1280, 800);
  const top = (name: string) =>
    screen.getByRole('button', { name, exact: true }).element().getBoundingClientRect().top;

  expect(top('Slower')).toBeCloseTo(top('4/4'), 0);
});

async function mountWithSheet() {
  const { screen } = await mount(393, 852);

  await tapChord(screen, 'C · I');
  window.scrollTo(0, 0);
  await keyButton(screen).click();
  await expect.element(sheet(screen)).toBeVisible();

  return screen;
}

test('with a sheet open, focusing Play does not scroll the page', async () => {
  const screen = await mountWithSheet();
  const at = window.scrollY;

  (screen.getByRole('button', { name: 'Play' }).element() as HTMLElement).focus();
  expect(window.scrollY).toBe(at);
});

test('a control that takes focus behind the sheet scrolls out from under it', async () => {
  const screen = await mountWithSheet();
  const top = () => sheet(screen).element().getBoundingClientRect().top;
  const buttons = pane(screen, 'left').querySelectorAll<HTMLButtonElement>('button:enabled');
  const last = [...buttons].at(-1) as HTMLButtonElement;

  await expect.poll(top).toBeLessThan(window.innerHeight / 2);
  expect(last.getBoundingClientRect().bottom).toBeGreaterThan(top());
  last.focus();
  expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(top() + 1);
});
