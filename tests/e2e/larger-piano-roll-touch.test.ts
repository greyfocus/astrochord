import { expect, test, type Page } from '@playwright/test';
import {
  expectTouchTargets,
  horizontalOverflow,
  MAX_CHORDS,
  NARROW,
  row,
  soundButton,
  watchPage,
} from './helpers.ts';
import {
  closeRoll,
  dialog,
  expander,
  openLoop,
  openRoll,
  PARTS,
  scroller,
} from './roll-helpers.ts';

/** The narrowest phone on its side. */
const SIDEWAYS = { width: 568, height: 320 };
/** A window too short for an arpeggio's rows, over a page that scrolls. */
const SHORT = { width: 393, height: 500 };
/** How far a finger drags, which keeps it on the screen, and in how many moves. */
const DRAG = 150;
const DRAG_MOVES = 10;
/** Long enough for a drag that reached the page to have moved it, in milliseconds. */
const AT_REST = 500;

watchPage();

/**
 * The part buttons that reach into the box of the button that closes, or, squeezed to fit beside
 * it where they should have wrapped, break their label.
 */
function crowdedParts(page: Page): Promise<string[]> {
  return dialog(page).evaluate((element) => {
    const close = element.querySelector('[aria-label="Close notes"]')?.getBoundingClientRect();
    const parts = [...element.querySelectorAll('[role="group"][aria-label="Parts"] button')];

    return parts
      .filter((part) => {
        const box = part.getBoundingClientRect();
        const meets =
          close === undefined ||
          (box.left < close.right &&
            box.right > close.left &&
            box.top < close.bottom &&
            box.bottom > close.top);
        // A rectangle for each line of each piece of text.
        const lines = [...part.childNodes]
          .filter((node) => node instanceof Text && node.data.trim() !== '')
          .flatMap((node) => {
            const range = document.createRange();

            range.selectNodeContents(node);

            return [...range.getClientRects()];
          });

        return meets || new Set(lines.map((line) => Math.round(line.top))).size > 1;
      })
      .map((part) => part.textContent.trim());
  });
}

/**
 * The page and the dialog fit sideways, every control of the dialog can be touched, and the parts
 * leave ✕ its place.
 */
async function expectFits(page: Page): Promise<void> {
  expect(await crowdedParts(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(dialog(page));
}

for (const size of [NARROW, SIDEWAYS]) {
  for (const all of [true, false]) {
    const on = all ? 'all parts on' : 'only the chords on';

    test(`fits a phone ${String(size.width)} px wide, ${on}`, async ({ page }) => {
      await page.setViewportSize(size);
      // No rising sheet: a box measured mid-animation is a rounding error short of its size.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openLoop(page, { length: MAX_CHORDS, sevenths: true, all });

      for (const part of all ? PARTS : (['chords'] as const)) {
        await openRoll(page, part);
        await expectFits(page);
        await closeRoll(page);
      }
    });
  }
}

interface Places {
  readonly row: number;
  readonly page: number;
}

function placesOf(page: Page): Promise<Places> {
  return row(page).evaluate((element) => ({ row: element.scrollLeft, page: window.scrollY }));
}

/** Sixteen chords on a narrow phone, the Chords lane in view. */
async function openLongRow(page: Page): Promise<void> {
  await page.setViewportSize(NARROW);
  await openLoop(page, { length: MAX_CHORDS });
  await expander(page, 'chords').evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
}

async function scrollToMiddle(page: Page): Promise<Places> {
  const middle = await row(page).evaluate((element) => {
    element.scrollLeft = Math.round((element.scrollWidth - element.clientWidth) / 2);

    return element.scrollLeft;
  });

  expect(middle).toBeGreaterThan(0);

  return placesOf(page);
}

test('a tap on ⤢ leaves a scrolled row where it is', async ({ page, hasTouch }) => {
  await openLongRow(page);

  const before = await scrollToMiddle(page);
  const box = await expander(page, 'chords').boundingBox();
  const at = {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };

  // Raw: a locator's click scrolls the row itself before it clicks.
  if (hasTouch) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);

  await expect(dialog(page)).toBeVisible();
  expect(await placesOf(page)).toEqual(before);
  await closeRoll(page);
  await expect(expander(page, 'chords')).toBeFocused();
  expect(await placesOf(page)).toEqual(before);
});

test('tabbing to ⤢ leaves a scrolled row where it is', async ({ page }) => {
  await openLongRow(page);
  // The stop before the ⤢. Focusing it moves the row, so the row is placed afterwards.
  await soundButton(page, 'chords').focus();

  const before = await scrollToMiddle(page);

  await page.keyboard.press('Tab');
  await expect(expander(page, 'chords')).toBeFocused();
  expect(await placesOf(page)).toEqual(before);
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(expander(page, 'chords')).toBeFocused();
  expect(await placesOf(page)).toEqual(before);
});

/** Drags one finger from the middle of the notes, up and to the left. */
async function dragNotes(page: Page): Promise<void> {
  const box = await scroller(page).boundingBox();
  const from = {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
  const devtools = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove', gone: number) =>
    devtools.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [{ x: from.x - gone, y: from.y - gone }],
    });

  await touch('touchStart', 0);

  for (let move = 1; move <= DRAG_MOVES; move += 1) {
    await touch('touchMove', (DRAG * move) / DRAG_MOVES);
  }

  await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const placeOfNotes = (page: Page) =>
  scroller(page).evaluate((element) => ({ left: element.scrollLeft, top: element.scrollTop }));

test('a drag in the notes scrolls them, not the page', async ({ page, browserName, hasTouch }) => {
  await page.setViewportSize(SHORT);
  await openLoop(page, { length: MAX_CHORDS });
  await openRoll(page, 'arp');

  if (browserName === 'webkit') {
    // WebKit's driver cannot drag: what keeps the page still is checked instead.
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
    await expect(scroller(page)).toHaveCSS('overscroll-behavior', 'contain');

    return;
  }

  test.skip(!hasTouch, 'there is no finger to drag with');

  const pageAt = () => page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  // At its top the page has somewhere to go, or the test says nothing.
  const room = await page.evaluate(() => {
    window.scrollTo(0, 0);

    return document.documentElement.scrollHeight - window.innerHeight;
  });

  expect(room).toBeGreaterThan(0);

  const before = await placeOfNotes(page);

  await dragNotes(page);
  await expect.poll(async () => (await placeOfNotes(page)).left).toBeGreaterThan(before.left);
  await expect.poll(async () => (await placeOfNotes(page)).top).toBeGreaterThan(before.top);
  // Only a drag that starts where the notes end could go on into the page.
  await scroller(page).evaluate((element) => {
    element.scrollTo(element.scrollWidth, element.scrollHeight);
  });
  await dragNotes(page);
  await page.waitForTimeout(AT_REST);
  expect(await pageAt()).toEqual({ x: 0, y: 0 });
});
