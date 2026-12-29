import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  expectTouchTargets,
  horizontalOverflow,
  lane,
  openSound,
  openSaved,
  PLAYING_WAIT,
  play,
  tap,
  watchPage,
} from './helpers.ts';

const UNDO = 'Undo: bring back what was replaced or cleared';
const PRESSES = 5;

watchPage();

/** Four chords and an arpeggio, saved before there were shapes. */
const LOOP = {
  version: 1,
  progression: [1, 5, 6, 4].map((degree) => ({ degree, borrowed: false, seventh: false })),
  parts: { arp: { on: true } },
};

function shape(page: Page, name: string): Locator {
  return page
    .getByRole('group', { name: 'Shape', exact: true })
    .getByRole('button', { name, exact: true });
}

/** One of Custom's four values, which the slider then sets. */
function value(page: Page, name: string): Locator {
  return page
    .getByRole('group', { name: 'Values', exact: true })
    .getByRole('button', { name: new RegExp(`^${name}`) });
}

function slider(page: Page, name: string): Locator {
  return page.getByRole('slider', { name, exact: true });
}

/** Where the playhead stands on the arpeggiator's lane; it moves on while the loop plays. */
function here(page: Page): Promise<number> {
  return lane(page, 'arp').evaluate((element) =>
    Number(element.querySelector('.playhead')?.getAttribute('x1') ?? Number.NaN),
  );
}

async function expectMovesOn(page: Page): Promise<void> {
  await expect.poll(() => here(page), { timeout: PLAYING_WAIT }).toBeGreaterThanOrEqual(0);

  const before = await here(page);

  await expect.poll(() => here(page), { timeout: PLAYING_WAIT }).not.toBe(before);
}

test('a part is shaped by name and by hand while it plays, and keeps it', async ({ page }) => {
  await openSaved(page, LOOP);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await openSound(page, 'arp');
  await expect(shape(page, 'Natural')).toHaveAttribute('aria-pressed', 'true');

  await shape(page, 'Long tail').click();
  await expect(shape(page, 'Long tail')).toHaveAttribute('aria-pressed', 'true');
  await expect(slider(page, 'Release')).toHaveCount(0);

  await shape(page, 'Custom').click();
  await value(page, 'Release').click();

  const release = slider(page, 'Release');
  const longTail = await release.getAttribute('aria-valuetext');

  await release.focus();

  for (let i = 0; i < PRESSES; i += 1) await page.keyboard.press('ArrowRight');

  const changed = await release.getAttribute('aria-valuetext');

  expect(changed).not.toBe(longTail);
  await expectMovesOn(page);
  await expectTouchTargets(page);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await page.reload();
  await openSound(page, 'arp');
  await expect(shape(page, 'Custom')).toHaveAttribute('aria-pressed', 'true');
  await value(page, 'Release').click();
  await expect(release).toHaveAttribute('aria-valuetext', changed ?? '');

  await shape(page, 'Natural').click();
  await expect(release).toHaveCount(0);
});

test('a new idea makes a shaped part Natural, and Undo brings the shape back', async ({ page }) => {
  await openSaved(page, LOOP);
  await openSound(page, 'chords');
  await shape(page, 'Soft').click();
  await closeDetail(page);

  await page.getByRole('button', { name: 'New idea' }).first().click();
  await openSound(page, 'chords');
  await expect(shape(page, 'Natural')).toHaveAttribute('aria-pressed', 'true');
  await closeDetail(page);

  await tap(page, UNDO);
  await openSound(page, 'chords');
  await expect(shape(page, 'Soft')).toHaveAttribute('aria-pressed', 'true');
});

test('the curve is dragged while the loop plays, which makes the shape Custom', async ({
  page,
}) => {
  await openSaved(page, LOOP);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  await openSound(page, 'arp');

  const handle = page.locator('[data-handle="decay"]');
  const box = await handle.boundingBox();
  const middle = {
    x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
    y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
  };
  const scrolled = await page.evaluate(() => window.scrollY);
  const notes = await lane(page, 'arp').locator('rect').count();

  // The pluck holds nothing: pulled up, it does.
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + 4, middle.y - 30, { steps: 5 });
  await page.mouse.up();

  await expect(shape(page, 'Custom')).toHaveAttribute('aria-pressed', 'true');
  await expect(value(page, 'Sustain')).toHaveAttribute('aria-pressed', 'true');
  await expect(slider(page, 'Sustain')).not.toHaveValue('0');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('');
  expect(await lane(page, 'arp').locator('rect').count()).toBe(notes);
  await expectMovesOn(page);
});
