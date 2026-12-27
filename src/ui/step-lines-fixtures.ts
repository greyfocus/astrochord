/** What the tests of the lines under the grid share: a loop of three bars, played bar by bar. */
import { expect } from 'vitest';
import { page } from 'vitest/browser';

import { START_DELAY } from '$playback/player';

import { BAR, INTO_BAR, chip, memoryStore, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { box } from './roll-fixtures';

export const BARS = [0, 1, 2];
export const RINGING = 'Still ringing from the bar before:';

/** The page at this size with this record saved, whose loop has as many chords as `BARS`. */
export async function mountBars(width: number, height: number, record: object) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore(record) });
  let from = 0;

  /** Plays on until the bar, from 0, is sounding. */
  const playTo = async (bar: number) => {
    const time = START_DELAY + bar * BAR + INTO_BAR;
    const caption = `Chord part, bar ${String(bar + 1)} of ${String(BARS.length)}`;

    s.tickThrough(from, time);
    from = time;
    await expect.element(screen.getByText(caption)).toBeVisible();
  };

  return { s, screen, playTo };
}

export const all = (screen: Screen, selector: string) => [
  ...screen.container.querySelectorAll<HTMLElement>(selector),
];

/** Where the dice stands within the sheet, which may itself be scrolled. */
export const diceTop = (screen: Screen) =>
  box(chip(screen, 'Roll voicing and pattern').element()).top -
  box(all(screen, '.sheet-body')[0] as HTMLElement).top;

export function expectOnePlace(tops: readonly number[]): void {
  for (const top of tops) expect(top).toBeCloseTo(Number(tops[0]), 0);
}
