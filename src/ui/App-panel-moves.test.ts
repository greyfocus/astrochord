/** How a part's panel moves on compact screens, and what a change of size does to it. */
import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { prefersReducedMotion } from 'svelte/motion';
import { closeDetail, mountLoop, openSound } from './app-fixtures';
import { boxOf, opener, panel, places, still } from './panel-fixtures';

afterEach(async () => {
  vi.restoreAllMocks();
  document.body.style.paddingBottom = '';
  await page.viewport(414, 896);
});

test('while it moves, everything keeps its place in the page', async () => {
  await mountLoop(390, 844);

  const before = places();
  const seen: number[][] = [];
  const scrolls: number[] = [];

  opener('bass').click();

  for (let frame = 0; frame < 6; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    seen.push(places());
    scrolls.push(window.scrollY);
  }

  for (const each of seen)
    each.forEach((top, index) => {
      expect(top).toBeCloseTo(before[index] ?? Number.NaN, 0);
    });

  await still();
  // They were seen on the way, not before or after it.
  expect(scrolls.some((at) => at > 0 && at < window.scrollY)).toBe(true);
});

test('closed while it opens, and opened while it closes, it ends where it should', async () => {
  await mountLoop(390, 844);
  window.scrollTo(0, 40);
  opener('bass').click();
  await new Promise((resolve) => setTimeout(resolve, 100));
  opener('bass').click();
  await expect.poll(panel).toBeNull();
  expect(window.scrollY).toBe(40);

  opener('bass').click();
  await still();
  opener('bass').click();
  await new Promise((resolve) => setTimeout(resolve, 100));
  opener('bass').click();
  await expect.poll(() => boxOf('bass').top).toBeCloseTo(6, 0);
  await still();
  await userEvent.keyboard('{Escape}');
  await expect.poll(panel).toBeNull();
  expect(window.scrollY).toBe(40);
});

test('a resize while it opens ends with the lane at the top', async () => {
  await mountLoop(390, 844);
  opener('bass').click();
  await new Promise((resolve) => setTimeout(resolve, 60));
  await page.viewport(844, 390);
  await still();
  await expect.poll(() => boxOf('bass').top).toBeCloseTo(6, 0);
});

test('a resize keeps the lane at the top and the panel under it', async () => {
  const { screen } = await mountLoop(390, 844);

  await openSound(screen, 'bass');
  await still();
  await page.viewport(844, 390);
  await expect.poll(() => boxOf('bass').top).toBeCloseTo(6, 0);
  await expect
    .poll(() => panel().getBoundingClientRect().top - boxOf('bass').bottom)
    .toBeCloseTo(4, 0);
});

test('turned wide, the pane takes over at once with the focus, and back', async () => {
  const { screen } = await mountLoop(768, 1024);

  document.body.style.paddingBottom = '100vh';
  window.scrollTo(0, 30);

  const at = window.scrollY;

  expect(at).toBe(30);
  opener('arp').click();
  await still();
  await page.viewport(1280, 800);
  await expect.poll(panel).toBeNull();
  await expect.element(screen.getByRole('heading', { name: 'Arp sound' })).toHaveFocus();
  expect(document.querySelector('[inert]')).toBeNull();
  await page.viewport(768, 1024);
  await expect.poll(panel).not.toBeNull();
  await still();
  await expect.element(screen.getByRole('heading', { name: 'Arp sound' })).toHaveFocus();
  expect(boxOf('arp').top).toBeCloseTo(6, 0);
  await closeDetail(screen);
  expect(window.scrollY).toBe(at);
});

test('with reduced motion the page moves at once and the panel fades, a resize or not', async () => {
  vi.spyOn(prefersReducedMotion, 'current', 'get').mockReturnValue(true);
  await mountLoop(390, 844);
  window.scrollTo(0, 40);
  opener('bass').click();
  await vi.waitUntil(() => document.querySelector('.part-panel')?.getAnimations().length === 1, {
    interval: 5,
  });
  // As the fade begins, the page has moved.
  expect(boxOf('bass').top).toBeCloseTo(6, 0);

  const frames = (panel().getAnimations()[0]?.effect as KeyframeEffect).getKeyframes();

  expect(frames.every((each) => 'opacity' in each && !('transform' in each))).toBe(true);
  await still();
  opener('bass').click();
  await expect.poll(() => window.scrollY).toBe(40);
  // Still fading: it must not take the page back to the lane.
  window.dispatchEvent(new Event('resize'));
  await expect.poll(panel).toBeNull();
  expect(window.scrollY).toBe(40);
});
