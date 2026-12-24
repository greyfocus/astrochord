import { expect, test, type Page } from '@playwright/test';
import {
  button,
  closeDetail,
  expectTouchTargets,
  horizontalOverflow,
  lane,
  listen,
  NARROW,
  onOff,
  openLane,
  openSaved,
  peak,
  play,
  PLAYING_WAIT,
  progressionChips,
  showKeyboard,
  tap,
  watchPage,
} from './helpers.ts';

/** A part playing at full level peaks above this. */
const HEARD = 0.1;
/** Past this the output clips. */
const FULL_SCALE = 1;
/** How long the loud loop is listened to, in seconds of the audio clock. */
const LISTENED = 3;
/** Shorter than what the analyser holds, so that no sample goes unread, in milliseconds. */
const BETWEEN_READS = 200;

watchPage();

/** Where each note of the bass lane starts, and its pitch. */
function laneNotes(page: Page): Promise<string> {
  return lane(page, 'bass')
    .locator('rect')
    .evaluateAll((bars) =>
      bars
        .map((bar) => `${bar.getAttribute('x') ?? ''}:${bar.getAttribute('data-pitch') ?? ''}`)
        .join(' '),
    );
}

test('switches the bass on from its lane, walks, rolls, plays and finds it again', async ({
  page,
}) => {
  await page.goto('/');

  for (const chord of ['C · I', 'Am · vi', 'F · IV', 'G · V']) await tap(page, chord);

  await openLane(page, 'bass');
  await onOff(page, 'Bass line').click();
  await tap(page, 'Walking');
  await expect(button(page, 'Walking')).toHaveAttribute('aria-pressed', 'true');

  const first = await laneNotes(page);

  expect(first).not.toBe('');
  await tap(page, 'Roll a new line');
  await expect.poll(() => laneNotes(page)).not.toBe(first);

  const rolled = await laneNotes(page);

  await play(page);
  await closeDetail(page);
  await showKeyboard(page);
  await expect(page.locator('.key[data-lit~="bass"]').first()).toBeVisible({
    timeout: PLAYING_WAIT,
  });

  await page.reload();
  await expect(progressionChips(page)).toHaveCount(4);
  await expect.poll(() => laneNotes(page)).toBe(rolled);
  await openLane(page, 'bass');
  await expect(button(page, 'Walking')).toHaveAttribute('aria-pressed', 'true');
});

/** Spread sevenths in Block under a slow long arpeggio and a held bass, every part at full. */
function loudLoop() {
  const sound = 'soft-pad';

  return {
    version: 1,
    tempo: 60,
    chordKind: 'seventh',
    progression: [1, 4, 5, 1].map((degree) => ({ degree, borrowed: false, seventh: true })),
    parts: {
      chords: { on: true, voicing: 'spread', pattern: 'block', sound },
      arp: { on: true, rate: '1/4', gate: 'long', sound },
      bass: { on: true, rhythm: 'held' },
    },
  };
}

function audioTime(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __context: AudioContext }).__context.currentTime,
  );
}

test('three loud parts stay below full scale', async ({ page }) => {
  await listen(page);
  await openSaved(page, loudLoop());

  for (const part of ['chords', 'arp', 'bass'] as const) {
    await expect(lane(page, part).locator('rect')).not.toHaveCount(0);
  }

  await play(page);
  await expect.poll(() => peak(page)).toBeGreaterThan(HEARD);

  const until = (await audioTime(page)) + LISTENED;
  let loudest = await peak(page);

  while ((await audioTime(page)) < until) {
    await page.waitForTimeout(BETWEEN_READS);
    loudest = Math.max(loudest, await peak(page));
  }

  expect(loudest).toBeGreaterThan(HEARD);
  expect(loudest).toBeLessThan(FULL_SCALE);
});

test('fits a narrow phone', async ({ page }) => {
  await page.setViewportSize(NARROW);
  // No rising sheet: a box measured mid-animation is a rounding error short of its size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await tap(page, 'C · I');
  await openLane(page, 'bass');
  await onOff(page, 'Bass line').click();
  // The rhythm buttons, which Walking takes away.
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await tap(page, 'Walking');
  await page.getByRole('button', { name: /^More/ }).click();
  await expect(page.getByRole('textbox', { name: 'Seed' })).toBeVisible();

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await expectTouchTargets(page);
});
