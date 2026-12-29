import { expect, test, type Page } from '@playwright/test';
import { button, openSaved, play, watchPage } from './helpers.ts';

watchPage();

const LOOP = { version: 1, progression: [{ degree: 1, borrowed: false, seventh: false }] };

/** Opens the app in what it takes for a Safari with this many touch points; keeps its players. */
async function openIn(page: Page, touchPoints: number): Promise<void> {
  await page.addInitScript((maxTouchPoints) => {
    const players: HTMLAudioElement[] = [];

    Object.assign(window, { players });
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints });
    window.Audio = new Proxy(window.Audio, {
      construct(Whole) {
        const player = new Whole();

        players.push(player);

        return player;
      },
    });
  }, touchPoints);
  await openSaved(page, LOOP);
}

/**
 * Whether each player that the page has made plays a live track. Its clock moves only once the
 * stream has given it sound, if only zeros.
 */
const playing = (page: Page): Promise<boolean[]> =>
  page.evaluate(() =>
    (window as unknown as { players: HTMLAudioElement[] }).players.map(
      (each) =>
        !each.paused &&
        each.currentTime > 0 &&
        each.srcObject instanceof MediaStream &&
        each.srcObject.getAudioTracks()[0]?.readyState === 'live',
    ),
  );

test('Safari on a Mac gets one silent player, from the first Play on', async ({ page }) => {
  await openIn(page, 0);
  expect(await playing(page)).toEqual([]);
  await play(page);
  await expect.poll(() => playing(page)).toEqual([true]);
  await button(page, 'Stop').click();
  await play(page);
  expect(await playing(page)).toEqual([true]);
});

test('an iPhone or an iPad gets none', async ({ page }) => {
  await openIn(page, 5);
  await play(page);
  await expect(button(page, 'Stop')).toBeVisible();
  expect(await playing(page)).toEqual([]);
});
