/** The page with every part on, and its large notes as the tests open and measure them. */
import { expect } from 'vitest';
import { page } from 'vitest/browser';

import type { Part } from '$core/arrangement';

import { mountLoop } from './app-fixtures';
import type { Screen } from './app-fixtures';

const PHONE_WIDTH = 393;
const PHONE_HEIGHT = 852;
const WIDE_WIDTH = 1440;
const WIDE_HEIGHT = 900;

export const PHONE = [PHONE_WIDTH, PHONE_HEIGHT] as const;
export const WIDE = [WIDE_WIDTH, WIDE_HEIGHT] as const;
/** A rounding difference between two boxes that are meant to meet. */
export const NEAR = 1;
export const TOUCH = 44;

export const box = (element: Element) => element.getBoundingClientRect();

export const find = (screen: Screen, selector: string) =>
  screen.container.querySelector<HTMLElement>(selector);

export const expander = (screen: Screen, part: Part) =>
  find(screen, `[data-focus-key="roll-${part}"]`);

export const dialog = (screen: Screen) => find(screen, 'dialog');

export const inDialog = (screen: Screen) => page.elementLocator(dialog(screen) as HTMLElement);

export async function openRoll(screen: Screen, part: Part): Promise<void> {
  await page.elementLocator(expander(screen, part) as HTMLElement).click();
  await expect.element(page.elementLocator(dialog(screen) as HTMLElement)).toBeVisible();
}

export async function closeRoll(screen: Screen): Promise<void> {
  await inDialog(screen).getByRole('button', { name: 'Close notes' }).click();
  await expect.poll(() => dialog(screen)).toBeNull();
}

export async function switchTo(screen: Screen, name: string): Promise<void> {
  await inDialog(screen).getByRole('button', { name, exact: true }).click();
}

export const turnOn = async (screen: Screen, part: 'Arp' | 'Bass') => {
  await screen.getByRole('switch', { name: `${part} lane`, exact: true }).click();
};

/** The four chords tapped in, with every part on. */
export async function mount(size: readonly [number, number] = PHONE) {
  const mounted = await mountLoop(...size);

  await turnOn(mounted.screen, 'Arp');
  await turnOn(mounted.screen, 'Bass');

  return mounted;
}

export const noAudio = () => Promise.reject(new Error('no audio'));

/** The number, from 1, of the first bar whole between the roll's keyboard and its right edge. */
export function barShown(screen: Screen): number {
  const scroller = find(screen, 'dialog .roll-scroll');
  const left = find(screen, 'dialog .key');

  if (scroller === null || left === null) return 0;

  const bar = [...scroller.querySelectorAll<HTMLElement>('[data-bar]')].find(
    (each) => box(each).left >= box(left).right - NEAR && box(each).width > 0,
  );

  return bar === undefined ? 0 : Number(bar.dataset['bar']) + 1;
}
