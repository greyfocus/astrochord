import { expect, test, type Page } from '@playwright/test';
import { expectSoundOnOnce, gridSquares, openLane, tap, watchPage, onOff } from './helpers.ts';

const MOST_ROLLS = 20;
const ARP_CAPTION = 'Arpeggiator, bar 1 of 1';

watchPage();

async function expectRollKept(page: Page, mode: string): Promise<void> {
  await page.goto('/');
  await tap(page, 'C · I');
  await expectSoundOnOnce(page);

  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await page.getByRole('combobox', { name: 'More orders' }).selectOption({ label: mode });

  const first = await gridSquares(page, ARP_CAPTION);

  expect(first.length).toBeGreaterThan(0);

  let rolled = first;

  for (let roll = 0; roll < MOST_ROLLS && rolled.join() === first.join(); roll += 1) {
    await tap(page, 'Roll again');
    rolled = await gridSquares(page, ARP_CAPTION);
  }

  expect(rolled).not.toEqual(first);
  await page.reload();
  await openLane(page, 'arp');
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(rolled);
}

test('keeps the rolled arpeggiator notes across a reload', async ({ page }) => {
  await expectRollKept(page, 'Random');
});

test('keeps the invented riff across a reload', async ({ page }) => {
  await expectRollKept(page, 'Invent');
});

test('types a seed and keeps it across a reload', async ({ page }) => {
  await page.goto('/');
  await tap(page, 'C · I');
  await expectSoundOnOnce(page);

  await openLane(page, 'arp');
  await onOff(page, 'Arpeggiator').click();
  await page.getByRole('combobox', { name: 'More orders' }).selectOption({ label: 'Invent' });
  await page.getByRole('button', { name: /^More(?! orders)/ }).click();

  const seed = page.getByRole('textbox', { name: 'Seed' });
  const error = page.getByText('Type a whole number from 0 to 4,294,967,295.');
  const first = await gridSquares(page, ARP_CAPTION);

  await expect(seed).toHaveValue('1');
  await seed.fill('12345');
  await expect.poll(() => gridSquares(page, ARP_CAPTION)).not.toEqual(first);

  const typed = await gridSquares(page, ARP_CAPTION);

  await seed.fill('x');
  await expect(error).toBeVisible();
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(typed);
  await tap(page, 'Roll again');
  await expect(error).toBeHidden();
  await expect(seed).toHaveValue(/^\d+$/);
  await expect(seed).not.toHaveValue('x');
  await expect(seed).not.toHaveValue('12345');
  await seed.fill('12345');
  await expect.poll(() => gridSquares(page, ARP_CAPTION)).toEqual(typed);
  await page.reload();
  await openLane(page, 'arp');
  await page.getByRole('button', { name: 'More · seed 12345' }).click();
  await expect(seed).toHaveValue('12345');
  expect(await gridSquares(page, ARP_CAPTION)).toEqual(typed);
});
