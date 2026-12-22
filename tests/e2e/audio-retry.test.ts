import { expect, test } from '@playwright/test';
import { countAudioContexts, tap } from './helpers.ts';

const ENGINE_CHUNK = '**/*synth-sounds*';

test('audio that failed to start is tried again on the next tap', async ({ page }) => {
  // Blocked once, as a connection that drops would: the console says so, which is expected here.
  await page.route(ENGINE_CHUNK, (route) => route.abort(), { times: 1 });
  await countAudioContexts(page);
  await page.goto('/');

  const failed = page.getByText("Sound couldn't start. You can still build a progression.");

  await tap(page, 'C · I');
  await expect(failed).toBeVisible();
  // The context that got no engine is closed, not left running.
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __context: AudioContext }).__context.state),
    )
    .toBe('closed');
  await tap(page, 'F · IV');
  await expect(page.getByText('Sound on.')).toBeVisible();
});
