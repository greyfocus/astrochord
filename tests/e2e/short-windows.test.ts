import { expect, test, type Locator, type Page } from '@playwright/test';
import { button, closeDetail, lane, openSound, tap, underSheet, watchPage } from './helpers.ts';

/** Both too short to leave a sheet its usual share of the page. */
const SHORT = [
  { width: 852, height: 393 },
  { width: 320, height: 568 },
];

/** Room for the sheet's scrolling body at these sizes. */
const BODY_ROOM = 150;

watchPage();

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Opens a detail and closes it again, expecting the page not to move either time. */
async function openAndClose(page: Page, opener: Locator, shown: readonly Locator[]): Promise<void> {
  await opener.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
  // Focus it first: a tap alone does not focus a button in WebKit.
  await opener.focus();

  const at = await scrollY(page);

  await opener.press('Enter');

  for (const element of shown) {
    await expect.poll(() => underSheet(page, element)).toBeLessThanOrEqual(0);
    await expect(element).toBeInViewport({ ratio: 1 });
  }

  const body = await page.locator('.sheet .body').evaluate((element) => element.clientHeight);

  expect(body).toBeGreaterThanOrEqual(BODY_ROOM);
  expect(await scrollY(page)).toBe(at);
  await closeDetail(page);
  await expect(opener).toBeFocused();
  await expect(opener).toBeInViewport();
  expect(await scrollY(page)).toBe(at);
}

for (const size of SHORT) {
  test(`at ${String(size.width)} by ${String(size.height)} opening a detail never moves the page`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    // No rising sheet: its place is read as soon as it shows.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    for (const chord of ['C · I', 'Am · vi', 'F · IV', 'G · V']) await tap(page, chord);

    const tile = button(page, 'Am · vi, chord 2');
    const chords = lane(page, 'chords');

    await openAndClose(page, tile, [tile, chords]);
    await openAndClose(page, page.getByRole('button', { name: /▾$/ }), []);
    await openAndClose(page, button(page, 'Menu'), []);
    await openAndClose(page, button(page, 'Presets'), [button(page, 'Am · vi, chord 2')]);
  });

  test(`at ${String(size.width)} by ${String(size.height)} a part's sound fits without scrolling`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await tap(page, 'C · I');

    for (const part of ['chords', 'arp', 'bass'] as const) {
      await openSound(page, part);
      await button(page, 'Custom').click();
      await expect(page.getByRole('slider', { name: 'Attack' })).toBeInViewport({ ratio: 1 });

      const spare = await page
        .locator('.part-panel .body')
        .evaluate((element) => element.clientHeight - element.scrollHeight);

      expect(spare).toBe(0);
      expect(await underSheet(page, lane(page, part))).toBeLessThanOrEqual(0);
      await closeDetail(page);
    }
  });

  test(`at ${String(size.width)} by ${String(size.height)} a loaded preset says so clear of the sheet`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page
      .getByRole('region', { name: 'Your progression' })
      .getByRole('button', { name: 'Try a preset' })
      .click();
    await page.getByRole('button', { name: /^Axis/ }).click();

    const line = page.getByText('Loaded "Axis".');
    const undo = button(page, 'Undo');
    const tile = button(page, 'C · I, chord 1');

    for (const element of [tile, line, undo]) {
      await expect.poll(() => underSheet(page, element)).toBeLessThanOrEqual(0);
      await expect(element).toBeInViewport({ ratio: 1 });
    }

    const tiles = await tile.boundingBox();
    const said = await line.boundingBox();

    expect(said?.y).toBeGreaterThanOrEqual((tiles?.y ?? 0) + (tiles?.height ?? 0));
    await undo.click();
    await expect(line).toHaveCount(0);
  });
}
