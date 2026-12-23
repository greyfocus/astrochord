import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  expectTouchTargets,
  horizontalOverflow,
  MAX_CHORDS,
  NARROW,
  noteLines,
  openChord,
  openExplain,
  openLane,
  play,
  progressionChips,
  STORAGE_KEY,
  tap,
  watchPage,
} from './helpers.ts';

const FULL = 'Full: remove a chord to add more.';
/** Pitch class of F♯, whose sevenths have long names. */
const F_SHARP = 6;
/** 3/4 at the fastest tempo: 0.9 s a bar. */
const FAST = { meter: '3/4', tempo: 200 };
/** 1.5 s a bar: room to act within a bar on a slow machine. */
const SLOWER = { meter: '3/4', tempo: 120 };
/** Longer than a whole loop of sixteen bars at `SLOWER`, with room for a slow machine. */
const BAR_WAIT = 40_000;
/** As in the app: how far a tile may stick out and still count as whole. */
const TOLERANCE = 1;

watchPage();

/** Starts the page with sixteen F♯ major sevenths saved, fast enough to loop in a test. */
async function openSavedLoop(page: Page, speed = FAST): Promise<void> {
  const saved = {
    version: 1,
    tonic: F_SHARP,
    scale: 'major',
    ...speed,
    chordKind: 'seventh',
    progression: Array.from({ length: MAX_CHORDS }, (_, i) => ({
      degree: (i % 7) + 1,
      borrowed: false,
      seventh: true,
    })),
  };

  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(saved)] as const,
  );
  await page.goto('/');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
}

function tile(page: Page, index: number): Locator {
  return page.locator(`[data-focus-key="tile-${String(index)}"]`);
}

/** The row's sideways scroller. */
function row(page: Page): Locator {
  return page.locator('.scroll');
}

function scrollLeftOf(page: Page): Promise<number> {
  return row(page).evaluate((element) => element.scrollLeft);
}

/** Waits until the chord at this index sounds, looking every frame so that no bar is missed. */
async function waitForBar(page: Page, index: number): Promise<void> {
  await page.waitForFunction(
    (key) =>
      document.querySelector(`[data-focus-key="${key}"]`)?.closest('[aria-current="true"]') != null,
    `tile-${String(index)}`,
    { polling: 'raf', timeout: BAR_WAIT },
  );
}

/** Whether two tiles are whole in the row, read in the very frame the first starts to sound. */
async function rowAsBarStarts(
  page: Page,
  index: number,
): Promise<{ whole: boolean[]; scrollLeft: number }> {
  const handle = await page.waitForFunction(
    ([first, tolerance]) => {
      const tileAt = (at: number) =>
        document.querySelector(`[data-focus-key="tile-${String(at)}"]`);
      const scroller = document.querySelector('.scroll');

      if (scroller === null || tileAt(first)?.closest('[aria-current="true"]') == null) return null;

      const view = scroller.getBoundingClientRect();
      const whole = [first, first + 1].map((at) => {
        const box = tileAt(at)?.getBoundingClientRect();

        return (
          box !== undefined &&
          box.left >= view.left - tolerance &&
          box.right <= view.right + tolerance
        );
      });

      return { whole, scrollLeft: scroller.scrollLeft };
    },
    [index, TOLERANCE] as const,
    { polling: 'raf', timeout: BAR_WAIT },
  );

  return (await handle.jsonValue()) as { whole: boolean[]; scrollLeft: number };
}

async function middleOf(element: Locator): Promise<{ x: number; y: number }> {
  const box = await element.boundingBox();

  return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
}

/** With the row at its start: the first tile wholly past its edge, and the last whole one. */
function edgeTiles(page: Page): Promise<{ firstPast: number; lastWhole: number }> {
  return row(page).evaluate((scroller, tolerance) => {
    const view = scroller.getBoundingClientRect();
    const fade = Number.parseFloat(getComputedStyle(scroller).scrollPaddingLeft);
    const boxes = [...scroller.querySelectorAll('[data-focus-key^="tile-"]')].map((element) =>
      element.getBoundingClientRect(),
    );

    return {
      firstPast: boxes.findIndex((box) => box.left >= view.right),
      lastWhole: boxes.findLastIndex((box) => box.right <= view.right - fade + tolerance),
    };
  }, TOLERANCE);
}

test('fills to sixteen, makes room and fills again, and keeps them', async ({ page }) => {
  await page.goto('/');

  for (let i = 0; i < MAX_CHORDS; i += 1) await tap(page, 'C · I');

  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(page.getByText(FULL)).toBeVisible();
  await expect(button(page, 'Add a chord')).toHaveCount(0);

  await play(page);
  await waitForBar(page, 0);
  await openChord(page, 'C · I, chord 1');
  await tap(page, 'Remove C · I, chord 1');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS - 1);
  await expect(page.getByText(FULL)).toHaveCount(0);
  await tap(page, 'G · V');
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(button(page, 'Stop')).toBeVisible();

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(MAX_CHORDS);
  await expect(button(page, `G · V, chord ${String(MAX_CHORDS)}`)).toBeVisible();
});

test('turns the page while playing', async ({ page }) => {
  test.slow();
  await openSavedLoop(page);

  const { firstPast } = await edgeTiles(page);

  // A tile with another after it, or the test says nothing.
  expect(firstPast).toBeGreaterThan(0);
  expect(firstPast).toBeLessThan(MAX_CHORDS - 1);

  await play(page);
  // No retrying: an assertion that waits would let a row that moves a tile a bar catch up.
  const turned = await rowAsBarStarts(page, firstPast);

  expect(turned.whole).toEqual([true, true]);
  expect(turned.scrollLeft).toBeGreaterThan(0);

  await tap(page, 'Stop');
  await row(page).evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(page.locator('[data-fade="before"]')).toHaveCount(1);
  await expect(page.locator('[data-fade="after"]')).toHaveCount(0);
});

test('a tap at a bar line opens the tapped chord', async ({ page, browserName }, info) => {
  test.skip(info.project.name.startsWith('desktop'), 'there is no finger to tap with');
  test.slow();
  await openSavedLoop(page, SLOWER);

  const { lastWhole } = await edgeTiles(page);

  expect(lastWhole).toBeGreaterThan(0);
  // Two bars after it are waited for below.
  expect(lastWhole).toBeLessThan(MAX_CHORDS - 2);
  // Both are made ready before Play, while the row is at its start and no bar is running.
  const point = await middleOf(tile(page, 0));
  const devtools = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;

  await play(page);
  // Once the bar before the next page turn starts, a whole bar is left to act in.
  await waitForBar(page, lastWhole);

  if (devtools !== null) {
    // A finger that is down over the bar line, where the page would turn under it.
    await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await waitForBar(page, lastWhole + 1);
    await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    // WebKit's driver cannot hold a finger down: a whole tap in the bar before, so there only
    // the open card is tested.
    await page.touchscreen.tap(point.x, point.y);
  }

  await expect(tile(page, 0)).toHaveAttribute('aria-expanded', 'true');
  // Past the bar line and the wait after letting go, the open card still holds the row.
  await waitForBar(page, lastWhole + 2);
  expect(await scrollLeftOf(page)).toBe(0);
});

test('fits a narrow phone with sixteen sevenths', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSavedLoop(page);

  const expectFits = async (): Promise<void> => {
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await expectTouchTargets(page);
  };

  const expectLastInReach = async (lines: Locator): Promise<void> => {
    await expect(lines).toHaveCount(MAX_CHORDS);
    await lines.last().scrollIntoViewIfNeeded();
    await expect(lines.last()).toBeInViewport();
  };

  await test.step('nothing open', expectFits);

  await test.step('a chord card', async () => {
    await tile(page, 0).click();
    await expect(page.getByRole('tablist')).toBeVisible();
    await expectFits();
    await closeDetail(page);
  });

  await test.step('Explain', async () => {
    await openExplain(page);
    await expectLastInReach(page.locator('.sheet ol > li'));
    await expectFits();
    await closeDetail(page);
  });

  await test.step('Notes to copy', async () => {
    await openLane(page, 'chords');
    await expectLastInReach(await noteLines(page));
    await expectFits();
  });
});
