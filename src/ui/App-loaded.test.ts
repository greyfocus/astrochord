import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import {
  closeDetail,
  chooseIn,
  mountLoop,
  openKey,
  openLane,
  presetsUnstyled,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

const UNDO = 'Undo: bring back what was replaced or cleared';

const button = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });
const line = (screen: Screen) => screen.getByText(/^Loaded "Axis"\./);

/** A compact page with Axis just loaded and the presets closed again. */
async function loaded() {
  await page.viewport(414, 896);

  const { screen } = await mountLoop();

  await button(screen, 'Presets').click();
  // In its style, a change would take the Undo too.
  await presetsUnstyled(screen);
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await closeDetail(screen);
  await expect.element(line(screen)).toBeVisible();

  return screen;
}

const CHANGES: readonly [string, (screen: Screen) => Promise<void>][] = [
  [
    'tempo',
    async (screen) => {
      await openKey(screen);
      await button(screen, 'Faster').click();
      await closeDetail(screen);
    },
  ],
  [
    'time signature',
    async (screen) => {
      await openKey(screen);
      await chooseIn(screen, 'Time signature', '3/4');
      await closeDetail(screen);
    },
  ],
  [
    'chord kind',
    async (screen) => {
      await button(screen, 'Sevenths').click();
    },
  ],
  [
    'part',
    async (screen) => {
      await openLane(screen, 'arp');
      await screen.getByRole('switch', { name: 'Arpeggiator' }).click();
      await closeDetail(screen);
    },
  ],
  [
    'drums',
    async (screen) => {
      await openLane(screen, 'drums');
      await screen.getByRole('switch', { name: 'Drums', exact: true }).click();
      await closeDetail(screen);
    },
  ],
  [
    'chord rhythm',
    async (screen) => {
      await openLane(screen, 'chords');
      await screen.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Pulse');
      await closeDetail(screen);
    },
  ],
];

test.each(CHANGES)('a %s change ends the Loaded line and keeps Undo', async (_, change) => {
  const screen = await loaded();

  await change(screen);
  await expect.element(line(screen)).not.toBeInTheDocument();
  await expect.element(button(screen, UNDO)).toBeEnabled();
});

test('opening the keyboard row is not a change', async () => {
  const screen = await loaded();

  await button(screen, 'Keyboard').click();
  await expect.element(button(screen, 'Keyboard')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(line(screen)).toBeVisible();
});

test('a status region that is there before says a preset was loaded', async () => {
  await page.viewport(414, 896);

  const { screen } = await mountLoop();
  const stage = screen.getByRole('region', { name: 'Your progression' });
  const region = stage.getByRole('status');

  await expect.element(region).toBeInTheDocument();
  await expect.element(region).toHaveTextContent('');

  const before = region.element();

  await button(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await expect.element(region).toHaveTextContent('Loaded "Axis".');
  expect(region.element()).toBe(before);
  expect(region.element().querySelector('button')).toBeNull();
  await tapChord(screen, 'C · I');
  await expect.element(region).toHaveTextContent('');
});
