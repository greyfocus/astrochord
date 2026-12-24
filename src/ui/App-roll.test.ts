import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { IN_BAR_2, lane, mountLoop, openLane } from './app-fixtures';
import type { Screen } from './app-fixtures';
import {
  PHONE,
  WIDE,
  barShown,
  closeRoll,
  dialog,
  expander,
  find,
  mount,
  openRoll,
  switchTo,
} from './roll-app-fixtures';
import { NEAR, box } from './roll-fixtures';

afterEach(async () => {
  window.scrollTo(0, 0);
  await page.viewport(414, 896);
});

test.each([PHONE, WIDE])('each lane opens its own notes, at %i by %i', async (...size) => {
  const { screen } = await mount(size);
  const names = { chords: 'Chord notes', arp: 'Arp notes', bass: 'Bass notes' } as const;

  for (const part of ['chords', 'arp', 'bass'] as const) {
    await openRoll(screen, part);
    await expect.element(screen.getByRole('dialog', { name: names[part] })).toBeVisible();
    await closeRoll(screen);
    await expect.element(lane(screen, part)).toHaveAttribute('aria-expanded', 'false');
  }

  await openLane(screen, 'arp');
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'true');
  expect(dialog(screen)).toBeNull();
});

test('opens at the bar the step grid shows', async () => {
  const { s, screen } = await mount();

  const opensAt = async (bar: number) => {
    await openRoll(screen, 'chords');
    await expect.poll(() => barShown(screen)).toBe(bar);
    await closeRoll(screen);
  };

  await opensAt(1);
  await screen.getByRole('button', { name: 'F · IV, chord 3' }).click();
  await opensAt(3);
  await openLane(screen, 'chords');
  await opensAt(3);
  await screen.getByRole('button', { name: 'Close sheet' }).click();
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  s.at(IN_BAR_2);
  await expect.element(screen.getByText('Bar 2 of 4 · Am')).toBeVisible();
  await openRoll(screen, 'chords');
  await expect.poll(() => barShown(screen)).toBe(2);
});

async function expectOnlyNotesClose(screen: Screen, close: () => Promise<void>): Promise<void> {
  await openLane(screen, 'arp');
  await openRoll(screen, 'arp');
  await close();
  await expect.poll(() => dialog(screen)).toBeNull();
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => document.activeElement).toBe(expander(screen, 'arp'));
}

test.each([PHONE, WIDE])('Escape closes only the notes, at %i by %i', async (...size) => {
  const { screen } = await mount(size);

  await expectOnlyNotesClose(screen, () => userEvent.keyboard('{Escape}'));
  await userEvent.keyboard('{Escape}');
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'false');
});

test('a held Escape closes one thing', async () => {
  const { screen } = await mount();

  await expectOnlyNotesClose(screen, () => userEvent.keyboard('{Escape}'));

  const repeat = new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true });

  document.activeElement?.dispatchEvent(repeat);
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'true');
});

test.each([PHONE, WIDE])('✕ closes only the notes, at %i by %i', async (...size) => {
  const { screen } = await mount(size);

  await expectOnlyNotesClose(screen, () => closeRoll(screen));
});

test('switched to another part, focus returns to that lane', async () => {
  const { screen } = await mount();

  await openRoll(screen, 'chords');
  await switchTo(screen, 'Bass');
  await closeRoll(screen);
  await expect.poll(() => document.activeElement).toBe(expander(screen, 'bass'));
});

test('over a sheet, where one lane shows, focus returns to the lane that opened it', async () => {
  const { screen } = await mount();

  await openLane(screen, 'arp');
  await openRoll(screen, 'arp');
  await switchTo(screen, 'Bass');
  await closeRoll(screen);
  await expect.poll(() => document.activeElement).toBe(expander(screen, 'arp'));
});

test('Space plays straight after opening, and stops again', async () => {
  const { s, screen } = await mount();

  await openRoll(screen, 'arp');
  await expect.element(screen.getByRole('heading', { name: 'Arp notes' })).toHaveFocus();
  await userEvent.keyboard(' ');
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  await userEvent.keyboard(' ');
  await expect.poll(() => s.player.isPlaying()).toBe(false);
});

test('the notes follow the loop: the playhead, and the page turned to a new bar', async () => {
  const { s, screen } = await mount();

  await openRoll(screen, 'arp');
  await expect.poll(() => barShown(screen)).toBe(1);
  expect(find(screen, 'dialog .playhead')).toBeNull();
  await userEvent.keyboard(' ');
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  s.at(IN_BAR_2);
  await expect.poll(() => find(screen, 'dialog .playhead')).not.toBeNull();
  await expect.poll(() => barShown(screen)).toBe(2);

  const area = box(find(screen, 'dialog .roll-scroll') as HTMLElement);
  const bar = box(find(screen, 'dialog .roll-scroll [data-bar="1"]') as HTMLElement);

  expect(bar.right).toBeLessThanOrEqual(area.right + NEAR);
});

test('another part keeps the sideways place', async () => {
  const { screen } = await mount();

  await openRoll(screen, 'chords');
  await expect.poll(() => barShown(screen)).toBe(1);

  const scroller = () => find(screen, 'dialog .roll-scroll') as HTMLElement;

  scroller().scrollLeft = 200;
  await switchTo(screen, 'Bass');
  await expect.element(screen.getByRole('region', { name: 'Bass notes, drawn' })).toBeVisible();
  // Whatever the new notes move has moved two frames on.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect(scroller().scrollLeft).toBe(200);
});

/** Turns the wheel over an element, and waits for what would scroll to have done so. */
async function wheel(element: Element): Promise<void> {
  await userEvent.wheel(element, { delta: { y: 600 } });
  await new Promise((resolve) => setTimeout(resolve, 200));
}

test('the page behind does not scroll', async () => {
  const { screen } = await mountLoop(393, 500);

  window.scrollTo(0, 100);

  const before = window.scrollY;

  expect(before).toBeGreaterThan(0);
  // Not the runner's own click, which would scroll to the button first.
  expander(screen, 'chords')?.click();
  await expect.poll(() => find(screen, 'dialog .roll-scroll')?.clientHeight).toBeGreaterThan(0);

  const scroller = find(screen, 'dialog .roll-scroll') as HTMLElement;

  await wheel(find(screen, 'dialog header') as HTMLElement);
  expect(window.scrollY).toBe(before);
  scroller.scrollTop = scroller.scrollHeight;
  await wheel(scroller);
  expect(window.scrollY).toBe(before);
  await closeRoll(screen);
  expect(window.scrollY).toBe(before);
});

// They are out of sight, and every frame they move makes the browser compose the whole roll again.
test('while the roll covers them, the lanes hold no playhead', async () => {
  const { s, screen } = await mount();
  const onLanes = () => find(screen, '[data-focus-key^="lane-"] .playhead');

  await openRoll(screen, 'arp');
  await userEvent.keyboard(' ');
  await expect.poll(() => s.player.isPlaying()).toBe(true);
  s.at(IN_BAR_2);
  await expect.poll(() => find(screen, 'dialog .playhead')).not.toBeNull();
  expect(onLanes()).toBeNull();

  await closeRoll(screen);
  await expect.poll(onLanes).not.toBeNull();
});
