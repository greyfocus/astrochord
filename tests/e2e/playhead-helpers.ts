import { expect, type Page } from '@playwright/test';
import { lane, PLAYING_WAIT } from './helpers.ts';

/** Expects the playhead on a part's lane to move on, as it does while the loop plays. */
export async function expectMovesOn(
  page: Page,
  part: 'chords' | 'arp' | 'bass' | 'drums',
): Promise<void> {
  const here = (): Promise<number> =>
    lane(page, part).evaluate((element) =>
      Number(element.querySelector('.playhead')?.getAttribute('x1') ?? Number.NaN),
    );

  await expect.poll(here, { timeout: PLAYING_WAIT }).toBeGreaterThanOrEqual(0);

  const before = await here();

  // A playhead that has gone reads as not a number, which differs from every place but is none.
  await expect
    .poll(
      async () => {
        const now = await here();

        return now >= 0 && now !== before;
      },
      { timeout: PLAYING_WAIT },
    )
    .toBe(true);
}
