import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  expectTouchTargets,
  horizontalOverflow,
  lane,
  listen,
  MAX_CHORDS,
  NARROW,
  onOff,
  openLane,
  openSound,
  openSaved,
  peak,
  play,
  progressionChips,
  row,
  tap,
  tile,
  watchPage,
} from './helpers.ts';

const ALL_OFF = 'All parts are off. Turn one on to hear the loop.';
const PIANO = 'electric-piano';
/** A part playing at full level peaks above this; silence stays under the other. */
const HEARD = 0.1;
const SILENT = 0.001;
/** Longer than what the analyser holds, so that a peak read after it is all new, in seconds. */
const WINDOW = 1;
/** How far the row is scrolled for the dots' tests. */
const SCROLLED = 100;

watchPage();

/** A saved loop in the electric piano, the chords in the Pulse rhythm. */
function loop({ chords = true, arp = false, length = 4 } = {}) {
  return {
    version: 1,
    progression: Array.from({ length }, (_, i) => ({
      degree: (i % 7) + 1,
      borrowed: false,
      seventh: false,
    })),
    parts: {
      chords: { on: chords, pattern: 'pulse', sound: PIANO },
      arp: { on: arp, sound: PIANO },
    },
  };
}

async function openLoop(page: Page, saved = loop()): Promise<void> {
  await openSaved(page, saved);
  await expect(progressionChips(page)).toHaveCount(saved.progression.length);
}

function slider(page: Page): Locator {
  return page.getByRole('slider', { name: 'Level' });
}

/** The dot on a part's lane. */
function dot(page: Page, part: 'Chords' | 'Arp'): Locator {
  return onOff(page, `${part} lane`);
}

async function expectHeard(page: Page): Promise<void> {
  await expect.poll(() => peak(page)).toBeGreaterThan(HEARD);
}

async function expectSilence(page: Page): Promise<void> {
  await expect.poll(() => peak(page)).toBeLessThan(SILENT);
}

/** Waits until the analyser holds nothing from before this call, by the audio clock. */
async function hearAnew(page: Page): Promise<void> {
  const from = await page.evaluate(
    () => (window as unknown as { __context: AudioContext }).__context.currentTime,
  );

  await page.waitForFunction(
    (until) => (window as unknown as { __context: AudioContext }).__context.currentTime > until,
    from + WINDOW,
  );
}

test('a level is heard at once, and silent is silent', async ({ page }) => {
  await listen(page);
  await openLoop(page);
  await play(page);
  await expectHeard(page);

  await openSound(page, 'chords');
  await slider(page).press('Home');
  await expectSilence(page);
  await slider(page).press('End');
  await expectHeard(page);
});

test('one part silent leaves the other, in one sound', async ({ page }) => {
  await listen(page);
  await openLoop(page, loop({ arp: true }));
  await play(page);
  await expectHeard(page);

  await openSound(page, 'arp');
  await slider(page).press('Home');
  await hearAnew(page);
  await expectHeard(page);

  await openSound(page, 'chords');
  await slider(page).press('Home');
  await expectSilence(page);
});

test('a tapped chord is heard with every part off', async ({ page }) => {
  await listen(page);
  await openLoop(page, loop({ chords: false }));
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  // Until then the analyser holds zeros, whatever plays.
  await hearAnew(page);
  await expectSilence(page);

  await tap(page, 'C · I');
  await expectHeard(page);
});

test('switches parts from their lanes and keeps them', async ({ page }) => {
  await openLoop(page, loop({ arp: true }));
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await dot(page, 'Chords').click();
  await dot(page, 'Arp').click();
  await expect(page.getByText(ALL_OFF)).toBeVisible();
  await expect(button(page, 'Stop')).toBeVisible();

  await openSound(page, 'arp');
  await slider(page).fill('50');
  await expect(slider(page)).toHaveValue('50');
  await expect(button(page, 'Stop')).toBeVisible();

  await page.reload();
  await expect(dot(page, 'Chords')).toHaveAttribute('aria-checked', 'false');
  await expect(dot(page, 'Arp')).toHaveAttribute('aria-checked', 'false');
  await openSound(page, 'arp');
  await expect(slider(page)).toHaveValue('50');
});

function scrollOf(page: Page): Promise<{ row: number; page: number }> {
  return row(page).evaluate((element) => ({ row: element.scrollLeft, page: window.scrollY }));
}

/** Sixteen chords on a narrow phone, the Chords lane in view. */
async function openLongRow(page: Page): Promise<void> {
  await page.setViewportSize(NARROW);
  await openLoop(page, loop({ arp: true, length: MAX_CHORDS }));
  await dot(page, 'Chords').evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
}

async function scrollRow(page: Page): Promise<void> {
  await row(page).evaluate((element, to) => {
    element.scrollLeft = to;
  }, SCROLLED);
  await expect.poll(async () => (await scrollOf(page)).row).toBe(SCROLLED);
}

test("a tap on a lane's dot leaves the row where it is", async ({ page, hasTouch }) => {
  await openLongRow(page);
  await scrollRow(page);

  const before = await scrollOf(page);
  const box = await dot(page, 'Chords').boundingBox();
  const at = {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };

  // Raw: a locator's click scrolls the row itself before it clicks.
  if (hasTouch) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);

  await expect(dot(page, 'Chords')).toHaveAttribute('aria-checked', 'false');
  await expect(dot(page, 'Arp')).toHaveAttribute('aria-checked', 'true');
  await expect(dot(page, 'Chords')).toBeFocused();
  await expect(page.locator('.sheet, .part-panel')).toHaveCount(0);
  await expect(lane(page, 'chords')).toHaveAttribute('aria-expanded', 'false');
  expect(await scrollOf(page)).toEqual(before);
});

test("tabbing to a lane's dot leaves the row where it is", async ({ page }) => {
  await openLongRow(page);
  // The stop before the dot. Focusing it moves the row, so the row is placed afterwards.
  await tile(page, MAX_CHORDS - 1).focus();
  await scrollRow(page);

  await page.keyboard.press('Tab');

  await expect(dot(page, 'Chords')).toBeFocused();
  expect((await scrollOf(page)).row).toBe(SCROLLED);
});

test('fits a narrow phone with every part off', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLoop(page, loop({ chords: false }));
  await expect(page.getByText(ALL_OFF)).toBeVisible();

  const expectFits = async (): Promise<void> => {
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await expectTouchTargets(page);
  };

  await test.step('nothing open', expectFits);

  for (const part of ['chords', 'arp'] as const) {
    await test.step(`the ${part} panels`, async () => {
      await openLane(page, part);
      await expectFits();
      await openSound(page, part);
      await expect(slider(page)).toBeVisible();
      await expectFits();
      await closeDetail(page);
    });
  }
});
