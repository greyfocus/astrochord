import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { START_DELAY } from '$playback/player';
import { MAX_CHORDS } from '$state/progression';
import { SAVE_VERSION, STORAGE_KEY } from '$state/saved';
import {
  BAR,
  INTO_BAR,
  chip,
  lane,
  memoryStore,
  openLane,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const LOOP = [1, 6, 4, 5].map((degree) => ({ degree, borrowed: false, seventh: false }));

function record(arp: boolean, rest: object = {}) {
  return {
    version: SAVE_VERSION,
    tonic: 0,
    scale: 'major',
    meter: '4/4',
    tempo: 96,
    chordKind: 'triad',
    progression: LOOP,
    parts: { arp: { on: arp } },
    ...rest,
  };
}

async function mount(width: number, height: number, saved: object | undefined = record(true)) {
  await page.viewport(width, height);

  const s = setup();
  const store = memoryStore(saved);
  const screen = await renderApp({ connectAudio: s.connectAudio, store });

  return { s, screen, store };
}

const HINT = 'Tap a lane to change how it plays.';
const PARTS = ['chords', 'arp'] as const;

const rects = (screen: Screen, part: 'chords' | 'arp') =>
  lane(screen, part).element().querySelectorAll('rect').length;

const box = (screen: Screen, part: 'chords' | 'arp') => {
  const svg = lane(screen, part).element().querySelector('svg');

  if (svg === null) throw new Error('no roll');

  return svg.getBoundingClientRect();
};

const tileBox = (screen: Screen, position: number) =>
  screen
    .getByRole('button', { name: new RegExp(`, chord ${String(position)}$`) })
    .element()
    .getBoundingClientRect();

const keyboardRow = (screen: Screen) =>
  screen.getByRole('button', { name: 'Keyboard', exact: true });

const parts = (screen: Screen) => screen.getByRole('group', { name: 'Parts' });

test('each lane draws the notes its part plays', async () => {
  const { s, screen } = await mount(414, 896);

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  const end = START_DELAY + LOOP.length * BAR;

  s.tickThrough(0, end);

  // One pass of the loop: the player schedules a little of the next one ahead.
  const played = (sound: string) =>
    s.engine.played.filter((n) => n.sound === sound && n.time < end - INTO_BAR).length;

  expect(rects(screen, 'chords')).toBe(played('test'));
  expect(rects(screen, 'arp')).toBe(played('test-2'));
  expect(rects(screen, 'arp')).toBeGreaterThan(0);
});

test('an off arpeggiator keeps an empty lane that still opens its sheet', async () => {
  const { screen } = await mount(414, 896, record(false));

  expect(rects(screen, 'arp')).toBe(0);
  await expect.element(screen.getByText('Off · tap to add an arpeggio')).toBeVisible();
  await openLane(screen, 'arp');
  await expect.element(screen.getByRole('heading', { name: 'Arpeggiator' })).toHaveFocus();
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'true');
});

/** How far the edge between two bars in a lane is from the middle of the gap between their tiles. */
function skew(screen: Screen, bar: number): number {
  const roll = box(screen, 'chords');
  const gapMiddle = (tileBox(screen, bar).right + tileBox(screen, bar + 1).left) / 2;

  return Math.abs(roll.left + (roll.width * bar) / LOOP.length - gapMiddle);
}

test.each([
  [320, 568],
  [393, 852],
  [834, 1194],
  [1280, 800],
])('at %i by %i the lanes keep the tiles’ time axis, and one playhead', async (width, height) => {
  const { s, screen } = await mount(width, height);

  for (const bar of [1, 2, 3]) expect(skew(screen, bar)).toBeLessThan(1);

  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.at(START_DELAY + BAR);

  const playhead = (part: 'chords' | 'arp') =>
    lane(screen, part).element().querySelector('.playhead')?.getBoundingClientRect().left;

  await expect.poll(() => playhead('arp')).toBeDefined();
  await expect.poll(() => playhead('arp')).toBeCloseTo(playhead('chords') ?? 0, 0);
});

test('a row scrolled sideways takes the lanes with it', async () => {
  const full = Array.from({ length: MAX_CHORDS }, () => LOOP[0]);
  const { screen } = await mount(320, 568, record(true, { progression: full }));
  const scroller = screen.container.querySelector('.scroll') as HTMLElement;

  scroller.scrollLeft = scroller.scrollWidth;
  expect(scroller.scrollLeft).toBeGreaterThan(0);

  const roll = box(screen, 'chords');
  const last = tileBox(screen, MAX_CHORDS);
  const before = tileBox(screen, MAX_CHORDS - 1);

  expect(roll.left + (roll.width * (MAX_CHORDS - 1)) / MAX_CHORDS).toBeCloseTo(
    (before.right + last.left) / 2,
    0,
  );
  await expect.element(screen.getByText('Chords', { exact: false }).first()).toBeInViewport();
});

test('the lane hint goes with the first lane tapped', async () => {
  const { screen } = await mount(414, 896);

  // The chord hint comes first.
  await chip(screen, 'C · I, chord 1').click();
  await chip(screen, 'Close sheet').click();
  await expect.element(screen.getByText(HINT, { exact: false })).toBeVisible();
  await openLane(screen, 'chords');
  await screen.getByRole('button', { name: 'Close sheet' }).click();
  await expect.element(lane(screen, 'arp')).toBeVisible();
  expect(screen.getByText(HINT, { exact: false }).elements()).toHaveLength(0);
});

test('with no chords there is no lane hint', async () => {
  const { screen } = await mount(414, 896, {});

  expect(screen.getByText(HINT, { exact: false }).elements()).toHaveLength(0);
});

test('a lane tapped again closes its sheet and keeps focus', async () => {
  const { screen } = await mount(414, 896);

  await openLane(screen, 'chords');
  await openLane(screen, 'chords');
  await expect.element(lane(screen, 'chords')).toHaveAttribute('aria-expanded', 'false');
  await expect.element(lane(screen, 'chords')).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Close sheet' }).elements()).toHaveLength(0);
});

test.each(PARTS)(
  'compact: over the %s sheet the stage shows the row and that lane',
  async (part) => {
    const { screen } = await mount(414, 896);
    const other = part === 'chords' ? 'arp' : 'chords';

    await openLane(screen, part);
    await expect.element(lane(screen, part)).toBeVisible();
    await expect.element(lane(screen, other)).not.toBeVisible();
    await expect.element(chip(screen, 'C · I, chord 1')).toBeVisible();
    expect(keyboardRow(screen).elements()).toHaveLength(0);
    expect(screen.getByText(HINT, { exact: false }).elements()).toHaveLength(0);
  },
);

test.each([
  ['a chord', 'C · I, chord 1', true],
  ['the progression', 'Explain the progression', true],
  ['the key', 'C major · 96 · 4/4 ▾', false],
])('compact: over %s the stage shows the Chords lane: %s', async (_what, opener, shown) => {
  const { screen } = await mount(414, 896);

  await chip(screen, opener).click();
  await expect.element(screen.getByRole('button', { name: 'Close sheet' })).toBeVisible();
  expect(getComputedStyle(lane(screen, 'chords').element()).display !== 'none').toBe(shown);
  await expect.element(lane(screen, 'arp')).not.toBeVisible();
});

test('switching parts keeps the sheet, and closing it focuses the part’s lane', async () => {
  const { screen } = await mount(414, 896);

  await openLane(screen, 'chords');
  await parts(screen).getByRole('button', { name: 'Arp · on' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Arpeggiator' })).toHaveFocus();
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'true');
  await expect.element(lane(screen, 'chords')).not.toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(lane(screen, 'arp')).toHaveFocus();
});

test('wide: a part opens in the right pane, and its ✕ gives the lane focus back', async () => {
  const { screen } = await mount(1280, 800);
  const right = () => screen.container.querySelector('[data-pane="right"]')?.textContent;

  await openLane(screen, 'chords');
  await expect.element(screen.getByRole('heading', { name: 'Chord part' })).toHaveFocus();
  expect(right()).toContain('Voicing');
  await expect.element(lane(screen, 'arp')).toBeVisible();
  await chip(screen, 'Close pane').click();
  await expect.element(lane(screen, 'chords')).toHaveFocus();
});

test('compact: the keyboard row is closed, and opening it shows the keyboard and saves', async () => {
  const { screen, store } = await mount(414, 896);
  const saved = () =>
    (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { keyboardOpen?: boolean }).keyboardOpen;

  await expect.element(keyboardRow(screen)).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('group', { name: 'Keyboard' }).elements()).toHaveLength(0);
  await keyboardRow(screen).click();
  await expect.element(screen.getByRole('group', { name: 'Keyboard' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Keyboard' }).elements()).toHaveLength(0);
  expect(screen.container.querySelectorAll('[data-pitch][data-outline]').length).toBe(3);
  expect(saved()).toBe(true);
  await keyboardRow(screen).click();
  expect(saved()).toBe(false);
});

test('compact: a saved open keyboard row opens open', async () => {
  const { screen } = await mount(414, 896, record(true, { keyboardOpen: true }));

  await expect.element(keyboardRow(screen)).toHaveAttribute('aria-expanded', 'true');
  await expect.element(screen.getByRole('group', { name: 'Keyboard' })).toBeVisible();
});

test('wide: the keyboard and every note to copy show under the lanes, with no row', async () => {
  const { screen } = await mount(1280, 800);
  const views = screen.container.querySelector('[data-pane="views"]') as HTMLElement;

  expect(keyboardRow(screen).elements()).toHaveLength(0);
  await expect.element(screen.getByRole('heading', { name: 'Keyboard' })).toBeVisible();
  await expect.element(screen.getByRole('heading', { name: 'Notes to copy' })).toBeVisible();
  expect(views.querySelectorAll('.notes li')).toHaveLength(LOOP.length);
  expect(views.getBoundingClientRect().top).toBeGreaterThanOrEqual(box(screen, 'arp').bottom);
});

test.each([
  [1024, 768],
  [1024, 600],
])('at %i by %i the stage stays put while what is under it scrolls', async (width, height) => {
  const { screen } = await mount(width, height);
  const views = screen.container.querySelector('[data-pane="views"]') as HTMLElement;
  const top = () => box(screen, 'chords').top;
  const before = top();

  views.scrollTop = views.scrollHeight;
  expect(views.scrollTop).toBeGreaterThan(0);
  expect(top()).toBe(before);
  expect(views.clientHeight).toBeGreaterThan(100);
  expect(window.scrollY).toBe(0);
});

test('a chord added from the palette is drawn in the lanes', async () => {
  const { screen } = await mount(414, 896, {});

  await tapChord(screen, 'C · I');
  await expect.poll(() => rects(screen, 'chords')).toBeGreaterThan(0);
});

test.each(PARTS)('at 320 by 568 the %s sheet leaves its lane clear and tappable', async (part) => {
  const { screen } = await mount(320, 568);

  window.scrollTo(0, 0);
  await openLane(screen, part);

  const sheet = screen.getByRole('region', { name: /^(Chord part|Arpeggiator)$/ });
  const hidden = () =>
    lane(screen, part).element().getBoundingClientRect().bottom -
    sheet.element().getBoundingClientRect().top;

  await expect.element(sheet).toBeVisible();
  // Once the sheet has risen.
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(hidden()).toBeLessThanOrEqual(0);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
});
