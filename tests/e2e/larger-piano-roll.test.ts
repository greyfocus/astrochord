import { expect, test, type Page } from '@playwright/test';
import { lane, MAX_CHORDS, openLane, watchPage } from './helpers.ts';
import {
  closeRoll,
  dialog,
  expander,
  inDialog,
  NAMES,
  openLoop,
  openRoll,
  PARTS,
  type Part,
} from './roll-helpers.ts';

/** 3/4 at the fastest tempo: 0.9 s a bar. */
const FAST = { meter: '3/4', tempo: 200 };
/** How many page turns are waited for, and longer than they take, on a slow machine too. */
const TURNS = 3;
const TURNS_WAIT = 40_000;
/** How far a bar may stick out and still count as whole, as in the app. */
const TOLERANCE = 1;

watchPage();

/** The dialog shows this part: its title, its first note with the name on it, and that key. */
async function expectNotes(page: Page, part: Part): Promise<void> {
  await expect(page.getByRole('dialog', { name: `${NAMES[part]} notes` })).toBeVisible();

  const note = dialog(page).locator('[data-note]').first();
  const pitch = await note.getAttribute('data-pitch');
  const key = dialog(page).locator(`.keys [data-pitch="${pitch ?? ''}"]`);

  await expect(key).toHaveText(/^[A-G][♯♭]?\d$/);
  await expect(key).toBeInViewport();
  await expect(note).toBeInViewport();
  // The name drawn on the note; one with no room would be clipped out of sight.
  await expect(note.locator('.name')).toHaveText((await key.textContent()) ?? '');
  await expect(note.locator('.name')).toBeInViewport();
}

test("reads each part's notes", async ({ page }) => {
  await openLoop(page);

  const at = () => page.evaluate(() => window.scrollY);

  for (const part of PARTS) {
    await expander(page, part).scrollIntoViewIfNeeded();

    const before = await at();

    await openRoll(page, part);
    await expectNotes(page, part);
    await closeRoll(page);
    await expect(expander(page, part)).toBeFocused();
    await expect(page.locator('.sheet')).toHaveCount(0);
    expect(await at()).toBe(before);
  }

  await openRoll(page, 'chords');

  for (const part of ['arp', 'bass', 'chords'] as const) {
    await inDialog(page, part === 'chords' ? 'Chords' : NAMES[part]).click();
    await expectNotes(page, part);
  }

  await closeRoll(page);
});

/** The bar playing and what shows of the notes, across the window, in one frame. */
interface Turned {
  readonly bar: number;
  readonly barLeft: number;
  readonly barRight: number;
  readonly viewLeft: number;
  readonly viewRight: number;
}

/** Waits for this many page turns of the roll, and reads it in the very frame of the last. */
async function afterTurns(page: Page, turns: number): Promise<Turned> {
  const handle = await page.waitForFunction(
    (wanted) => {
      const seen = window as unknown as { __places: number[] | undefined };
      const places = (seen.__places ??= []);
      const find = (selector: string) => document.querySelector(`dialog ${selector}`) as Element;
      const roll = find('.roll-scroll');

      if (places.at(-1) !== roll.scrollLeft) places.push(roll.scrollLeft);

      // The first is where it opened.
      if (places.length <= wanted) return null;

      const position = (document.querySelector('dialog') as Element).textContent;
      const bar = Number(/Bar (\d+) of/.exec(position)?.[1]) - 1;
      const shown = find(`[data-bar="${String(bar)}"]`).getBoundingClientRect();

      return {
        bar,
        barLeft: shown.left,
        barRight: shown.right,
        viewLeft: find('.keys').getBoundingClientRect().right,
        viewRight: roll.getBoundingClientRect().left + roll.clientWidth,
      };
    },
    turns,
    { polling: 'raf', timeout: TURNS_WAIT },
  );

  return (await handle.jsonValue()) as Turned;
}

test('plays and turns its pages', async ({ page }) => {
  test.slow();
  await openLoop(page, { length: MAX_CHORDS, speed: FAST });
  await openRoll(page, 'chords');
  // Watched from before Play, so that no turn is missed.
  const turning = afterTurns(page, TURNS);

  await inDialog(page, 'Play').click();

  const turned = await turning;

  const which = `bar ${String(turned.bar + 1)}`;

  expect(turned.barLeft, which).toBeGreaterThanOrEqual(turned.viewLeft - TOLERANCE);
  expect(turned.barRight, which).toBeLessThanOrEqual(turned.viewRight + TOLERANCE);
  await inDialog(page, 'Stop').click();
  await expect(inDialog(page, 'Play')).toBeVisible();
});

test("opens over a part's panel and leaves it open", async ({ page, hasTouch }) => {
  await openLoop(page);
  await openLane(page, 'chords');
  await openRoll(page, 'chords');
  await expectNotes(page, 'chords');

  if (hasTouch) await inDialog(page, 'Close notes').click();
  else await page.keyboard.press('Escape');

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Chord notes', exact: true })).toBeVisible();
  await expect(lane(page, 'chords')).toHaveAttribute('aria-expanded', 'true');
  await expect(expander(page, 'chords')).toBeFocused();
});
