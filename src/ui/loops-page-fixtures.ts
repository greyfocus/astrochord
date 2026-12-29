import { adding, LOOPS_KEY } from '$state/loops';
import type { KeptLoop } from '$state/loops';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_SETTINGS } from '$state/settings';
import type { KeyValueStore } from '$state/saved';
import type { Degree } from '$core/theory';
import { bpm } from '$core/time';
import { page } from 'vitest/browser';

import { memoryStore, renderApp, setup, tapChord, LOOP } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { found, listText } from './loop-shelf-fixtures';

export const NEWER = "Your loops can't be read by this version. Reload the page and try again.";
export const EMPTY_LIST = 'No loops yet. Save one to come back to it later.';
export const KEPT =
  'Kept in this browser, which may clear them if you stay away for a while. Keep a copy in a file.';

/** A loop of these degrees, saved on the given day of December. */
export function keptLoop(
  name: string,
  day = 1,
  degrees: readonly Degree[] = [1],
  id = name,
): KeptLoop {
  return {
    id,
    name,
    savedAt: `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`,
    content: {
      settings: { ...DEFAULT_SETTINGS, tempo: bpm(78) },
      progression: degrees.map((degree) => ({ degree, borrowed: false, seventh: false })),
      parts: DEFAULT_PARTS,
    },
  };
}

/** A store whose kept list holds these loops, the last saved first. */
export function storeWith(...loops: readonly KeptLoop[]): KeyValueStore {
  const store = memoryStore();
  const newestFirst = [...loops].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  const records = newestFirst.reduceRight<readonly unknown[]>((all, loop) => adding(loop)(all), []);

  store.setItem(LOOPS_KEY, listText(records));

  return store;
}

/** The page at this size over this store, with `chords` of the four test chords tapped in. */
export async function loopsPage(
  store: KeyValueStore = memoryStore(),
  chords = LOOP.length,
  width = 414,
  height = 896,
) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  for (const chord of LOOP.slice(0, chords)) await tapChord(screen, chord);

  return { s, screen, store };
}

export const button = (screen: Screen, name: string) =>
  screen.getByRole('button', { name, exact: true });

export const heading = (screen: Screen, name: string) =>
  screen.getByRole('heading', { name, exact: true });

export async function openMenu(screen: Screen): Promise<void> {
  await button(screen, 'Menu').click();
}

export async function openLoops(screen: Screen): Promise<void> {
  await openMenu(screen);
  await screen.getByRole('button', { name: /^Your loops/ }).click();
}

/** Saves from the menu, which opens Your loops. */
export async function saveFromMenu(screen: Screen): Promise<void> {
  await openMenu(screen);
  await button(screen, 'Save this loop').click();
}

/** The rows' names, in order. */
export const rowNames = (screen: Screen) =>
  [...screen.container.querySelectorAll('li h3')].map((each) => each.textContent);

/** How often the page says `text`. */
export const timesSaid = (screen: Screen, text: string) =>
  screen.container.textContent.split(text).length - 1;

/** What the notice holds at each frame from now on. */
export function frames(container: Element) {
  const notice = found(container.querySelector('.notice'));
  const seen: string[] = [];

  const look = () => {
    seen.push(notice.textContent);

    if (notice.isConnected) requestAnimationFrame(look);
  };

  requestAnimationFrame(look);

  return seen;
}
