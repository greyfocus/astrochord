import { expect, test } from '@playwright/test';
import { openSaved, play, watchPage } from './helpers.ts';

watchPage();

/** The longest time between two notes that a loop of 1/16 notes may have, in seconds. */
const LONGEST_GAP = 0.3;
const LISTEN_MS = 4000;

/** A saved loop with the arpeggiator on, at its 1/16 notes. */
const LOOP = {
  version: 1,
  progression: [1, 6, 4, 5].map((degree) => ({ degree, borrowed: false, seventh: false })),
  parts: { arp: { on: true } },
};

test('the loop keeps time when the page’s timers run once a second, as in a hidden tab', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const SLOWEST = 1000;
    const whole = window.setInterval.bind(window);

    window.setInterval = ((run: () => void, ms = 0) =>
      whole(run, Math.max(ms, SLOWEST))) as typeof window.setInterval;

    const times: number[] = [];

    Object.assign(window, { noteTimes: times });

    // Every note sets out its envelope at its own times.
    for (const name of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime'] as const) {
      const set = Object.getOwnPropertyDescriptor(AudioParam.prototype, name)?.value as (
        ...args: number[]
      ) => AudioParam;

      Reflect.set(AudioParam.prototype, name, function (this: AudioParam, ...args: number[]) {
        times.push(args[1] ?? 0);

        return Reflect.apply(set, this, args);
      });
    }
  });
  await openSaved(page, LOOP);
  await play(page);
  await page.waitForTimeout(LISTEN_MS);

  const all = await page.evaluate(() => (window as unknown as { noteTimes: number[] }).noteTimes);
  // Not the ends of long notes, which are set ahead.
  const times = all.filter((time) => time > 0 && time < LISTEN_MS / 1000).sort((a, b) => a - b);
  const gaps = times.slice(1).map((time, index) => time - (times[index] ?? 0));

  // It plays to the end of the listening.
  expect(times.at(-1)).toBeGreaterThan(LISTEN_MS / 1000 - 2 * LONGEST_GAP);
  expect(times.length).toBeGreaterThan(LISTEN_MS / 1000 / LONGEST_GAP);
  expect(Math.max(...gaps)).toBeLessThan(LONGEST_GAP);
});
