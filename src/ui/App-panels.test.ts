/** A part's panel on compact screens: where it stands and what it takes out of use. */
import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { PARTS, PITCHED_PARTS } from '$core/arrangement';
import { chip, closeDetail, lane, mountLoop, openLane, openSound } from './app-fixtures';
import type { Screen } from './app-fixtures';
import { bar, boxOf, opener, panel, places, still } from './panel-fixtures';
import { BACK_LABEL } from './stage-copy.js';

afterEach(async () => {
  await page.viewport(414, 896);
});

const SIZES = [
  [390, 844],
  [320, 568],
  [844, 390],
] as const;

/** Every size at which the sound must show without scrolling. */
const WHOLE = [...SIZES, [375, 667], [390, 664], [430, 932]] as const;

test.each(SIZES)(
  'at %i by %i a panel fills the room under its lane, moves nothing else and goes back',
  async (width, height) => {
    await mountLoop(width, height);

    for (const from of [0, 60])
      for (const part of PARTS) {
        window.scrollTo(0, from);

        const at = window.scrollY;
        const before = places();

        opener(part).focus({ preventScroll: true });
        opener(part).click();
        await still();

        expect(boxOf(part).top).toBeCloseTo(6, 0);
        expect(panel().getBoundingClientRect().top - boxOf(part).bottom).toBeCloseTo(4, 0);
        expect(panel().getBoundingClientRect().bottom).toBeCloseTo(bar().top, 0);
        expect(places()).toEqual(before);

        await userEvent.keyboard('{Escape}');
        await expect.poll(panel).toBeNull();
        expect(window.scrollY).toBeCloseTo(at, 0);
        expect(places()).toEqual(before);
        expect(document.activeElement).toBe(opener(part));
      }
  },
);

test.each(WHOLE)(
  'at %i by %i all of a sound shows, and choosing Custom moves nothing',
  async (width, height) => {
    const { screen } = await mountLoop(width, height);
    const body = () => document.querySelector('.part-panel .body') as HTMLElement;
    const stays = () =>
      [
        ...document.querySelectorAll(
          '.part-panel :is(.toggle, .pair input, .tiles button, .drawing)',
        ),
      ].map((each) => each.getBoundingClientRect().top);

    for (const part of PITCHED_PARTS) {
      await openSound(screen, part);
      await still();
      expect(body().scrollHeight).toBeLessThanOrEqual(body().clientHeight);

      const before = stays();
      const curve = document.querySelector('.drawing')?.getBoundingClientRect().height;

      await chip(screen, 'Custom').click();
      await expect.element(screen.getByRole('slider', { name: 'Attack' })).toBeVisible();
      expect(body().scrollHeight).toBeLessThanOrEqual(body().clientHeight);
      expect(stays()).toEqual(before);
      expect(document.querySelector('.drawing')?.getBoundingClientRect().height).toBe(curve);
      await closeDetail(screen);
    }

    await openSound(screen, 'drums');
    await still();
    expect(body().scrollHeight).toBeLessThanOrEqual(body().clientHeight);
  },
);

test('each button opens its own side, and the other changes it in place', async () => {
  const { screen } = await mountLoop();

  await openSound(screen, 'arp');
  await expect.element(screen.getByRole('heading', { name: 'Arp sound' })).toHaveFocus();
  expect(screen.getByRole('switch', { name: 'Arpeggiator' }).elements()).toHaveLength(0);
  await still();

  const at = window.scrollY;

  await openLane(screen, 'arp');
  await expect.element(screen.getByRole('heading', { name: 'Arp notes' })).toBeVisible();
  expect(screen.getByRole('slider', { name: 'Level' }).elements()).toHaveLength(0);
  expect(window.scrollY).toBe(at);
  await openLane(screen, 'arp');
  await expect.poll(panel).toBeNull();
  await expect.element(lane(screen, 'arp')).toHaveFocus();
});

test('what a panel covers is out of use, and comes back as it closes', async () => {
  const { screen } = await mountLoop();
  const inert = (selector: string) => document.querySelector(selector)?.closest('[inert]') !== null;

  await openSound(screen, 'arp');

  for (const covered of ['.top button', '.tile', '.plus', '#chord-buttons', '.keys button'])
    expect(inert(covered), covered).toBe(true);

  expect(inert('.lane[data-part="chords"]')).toBe(true);
  expect(inert('.lane[data-part="arp"]')).toBe(false);
  expect(inert('.bottom button')).toBe(false);
  // It would not be announced from inside what is inert.
  expect(inert('[data-pane="middle"] [role="status"]')).toBe(false);

  await closeDetail(screen);
  expect(document.querySelector('[inert]')).toBeNull();
});

const closers: readonly [string, (screen: Screen) => Promise<void>][] = [
  ['its ✕', closeDetail],
  ['the ✕ beside Play', (screen) => chip(screen, BACK_LABEL).click()],
  ['its button again', (screen) => openSound(screen, 'bass')],
  [
    'a pull at its header',
    () => {
      const header = document.querySelector('.part-panel .bar h2') as HTMLElement;
      const point = (type: string, clientY: number) =>
        new PointerEvent(type, { bubbles: true, clientY });

      header.dispatchEvent(point('pointerdown', 200));
      header.dispatchEvent(point('pointermove', 260));
      header.dispatchEvent(point('pointerup', 260));

      return Promise.resolve();
    },
  ],
];

test.each(closers)('%s closes it and gives the sound button the focus', async (_how, close) => {
  const { screen } = await mountLoop();

  await openSound(screen, 'bass');
  await still();
  await close(screen);
  await expect.poll(panel).toBeNull();
  expect(document.activeElement).toBe(opener('bass'));
  // The button beside Play goes with the panel.
  expect(chip(screen, BACK_LABEL).elements()).toHaveLength(0);
});

test('a short pull leaves it open, where it was', async () => {
  const { screen } = await mountLoop();

  await openSound(screen, 'arp');
  await still();

  const { top } = panel().getBoundingClientRect();
  const header = document.querySelector('.part-panel .bar h2') as HTMLElement;
  const point = (type: string, clientY: number) =>
    header.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY }));

  point('pointerdown', 200);
  point('pointermove', 230);
  await expect.poll(() => panel().getBoundingClientRect().top).toBeCloseTo(top + 30, 0);
  point('pointercancel', 230);
  await expect.poll(() => panel().getBoundingClientRect().top).toBeCloseTo(top, 0);
});

test('a second finger or the other mouse button does not pull it', async () => {
  const { screen } = await mountLoop();

  await openSound(screen, 'arp');
  await still();

  const header = document.querySelector('.part-panel .bar h2') as HTMLElement;
  const point = (type: string, clientY: number, more: PointerEventInit = {}) =>
    header.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY, pointerId: 1, ...more }));

  point('pointerdown', 200, { button: 2 });
  point('pointermove', 400);
  point('pointerup', 400);
  point('pointerdown', 200);
  point('pointermove', 700, { pointerId: 2 });
  point('pointerup', 700, { pointerId: 2 });
  point('pointerup', 200);
  await still();
  await expect.element(screen.getByRole('heading', { name: 'Arp sound' })).toBeVisible();
  expect(panel().style.getPropertyValue('--pull')).toBe('0px');
});

test('an off part’s sound can be turned on beside its heading, which takes the focus', async () => {
  const { screen } = await mountLoop();

  await openSound(screen, 'bass');
  await chip(screen, 'Turn on').click();
  await expect.element(screen.getByRole('heading', { name: 'Bass sound' })).toHaveFocus();
  expect(chip(screen, 'Turn on').elements()).toHaveLength(0);
  await expect
    .element(screen.getByRole('switch', { name: 'Bass lane' }))
    .toHaveAttribute('aria-checked', 'true');
});

test('from a chord’s card, the lane’s sound takes the card’s place', async () => {
  const { screen } = await mountLoop();

  await chip(screen, 'Am · vi, chord 2').click();
  await openSound(screen, 'chords');
  await expect.element(screen.getByRole('heading', { name: 'Chord sound' })).toBeVisible();
  await still();
  await expect.poll(() => document.querySelector('.sheet')).toBeNull();
  expect(boxOf('chords').top).toBeCloseTo(6, 0);
  expect(panel().getBoundingClientRect().top - boxOf('chords').bottom).toBeCloseTo(4, 0);
});
