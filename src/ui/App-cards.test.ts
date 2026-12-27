import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { MAX_CHORDS } from '$state/progression';
import {
  IN_BAR_2,
  chip,
  lane,
  LOOP,
  memoryStore,
  mountLoop as mount,
  progression,
  renderApp,
  setup,
  tapChord,
} from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
  vi.restoreAllMocks();
});

const WIDE = [1280, 800] as const;

const tile = (screen: Screen, index: number) =>
  chip(screen, `${LOOP[index] ?? ''}, chord ${String(index + 1)}`);

const title = (screen: Screen) => screen.getByRole('heading', { name: 'Your progression' });

const card = (screen: Screen, name: RegExp) => screen.getByRole('heading', { name });

const explain = (screen: Screen) => chip(screen, 'Explain the progression');

test('compact: a tile opens its card in the sheet and pins the row', async () => {
  const { screen } = await mount();

  await expect.element(screen.getByText(/Tap a chord to explore it\./)).toBeVisible();
  await tile(screen, 1).click();
  await expect.element(card(screen, /^Am · vi · Tonic\./)).toHaveFocus();
  await expect.element(screen.getByRole('region', { name: 'Am · vi' })).toBeVisible();
  await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(/Tap a chord to explore it\./).elements()).toHaveLength(0);
  await expect.element(lane(screen, 'arp')).not.toBeVisible();
  await expect.element(chip(screen, 'Dm · ii')).toBeInTheDocument();
  expect(getComputedStyle(title(screen).element().closest('.pane') as Element).position).toBe(
    'sticky',
  );
  await screen.getByRole('button', { name: 'Close sheet' }).click();
  await expect.element(lane(screen, 'arp')).toBeVisible();
  expect(screen.getByText(/Tap a chord to explore it\./).elements()).toHaveLength(0);
});

test.each(['✕', 'Escape', 'its tile'])(
  'closing the card by %s clears the selection',
  async (by) => {
    const { screen } = await mount();

    await tile(screen, 1).click();

    if (by === 'Escape') await userEvent.keyboard('{Escape}');
    else if (by === '✕') await chip(screen, 'Close sheet').click();
    else await tile(screen, 1).click();

    await expect.element(card(screen, /^Am · vi/)).not.toBeInTheDocument();
    await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'false');
    await expect.element(tile(screen, 1)).toHaveFocus();
    await expect.element(lane(screen, 'arp')).toBeVisible();
  },
);

test('the chosen tab stays for the next tile', async () => {
  const { screen } = await mount(...WIDE);

  await tile(screen, 1).click();
  await screen.getByRole('tab', { name: "Why it's here" }).click();
  await tile(screen, 2).click();
  await expect.element(card(screen, /^F · IV/)).toHaveFocus();
  await expect
    .element(screen.getByRole('tab', { name: "Why it's here" }))
    .toHaveAttribute('aria-selected', 'true');
});

test('Add inserts after the chord and the card follows the new one', async () => {
  const { screen } = await mount();

  await tile(screen, 1).click();
  await chip(screen, 'Add F · IV after Am · vi').click();
  await expect.element(progression(screen)).toHaveLength(LOOP.length + 1);
  await expect.element(card(screen, /^F · IV/)).toHaveFocus();
  await expect.element(chip(screen, 'F · IV, chord 3')).toHaveAttribute('aria-expanded', 'true');
});

test('a full progression disables every Add in Where next', async () => {
  const { screen } = await mount();

  for (let i = LOOP.length; i < MAX_CHORDS; i += 1) await tapChord(screen, 'C · I');

  await tile(screen, 1).click();
  const adds = () => screen.getByRole('button', { name: /^Add .* after Am · vi$/ }).elements();

  await expect.poll(() => adds().length).toBeGreaterThan(0);

  for (const add of adds()) await expect.element(add).toBeDisabled();
});

test('moving keeps the card on the moved chord, and closing returns to its tile', async () => {
  const { screen } = await mount();

  await tile(screen, 1).click();
  await chip(screen, 'Move Am · vi later').click();
  await expect.element(card(screen, /^Am · vi/)).toBeVisible();
  await expect.element(screen.getByText('Bar 3 of 4')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(chip(screen, 'Am · vi, chord 3')).toHaveFocus();
});

test.each([
  [1, 'F · IV, chord 2'],
  [3, 'F · IV, chord 3'],
])('removing the chord at %i closes the card and focuses %s', async (index, next) => {
  const { screen } = await mount();

  await tile(screen, index).click();
  await chip(screen, `Remove ${LOOP[index] ?? ''}, chord ${String(index + 1)}`).click();
  await expect.element(progression(screen)).toHaveLength(LOOP.length - 1);
  await expect.element(chip(screen, 'Close sheet')).not.toBeInTheDocument();
  await expect.element(chip(screen, next)).toHaveFocus();
  await expect.element(chip(screen, next)).toHaveAttribute('aria-expanded', 'false');
});

test('removing the only chord focuses New idea, which takes the + button’s place', async () => {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  await tapChord(screen, 'C · I');
  await chip(screen, 'C · I, chord 1').click();
  await chip(screen, 'Remove C · I, chord 1').click();
  await expect.element(chip(screen, 'New idea').first()).toHaveFocus();
});

test('a roll closes the card, and Undo brings no selection back without one', async () => {
  const { screen } = await mount(...WIDE);

  await tile(screen, 1).click();
  await screen.getByRole('button', { name: 'Roll chords' }).click();
  await expect.element(card(screen, /· (Tonic|Subdominant|Dominant)\./)).not.toBeInTheDocument();
  await screen.getByRole('button', { name: /^Undo/ }).click();
  await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'false');
});

test('opening something else closes the chord card and clears the selection', async () => {
  const { screen } = await mount();

  await tile(screen, 1).click();
  await explain(screen).click();
  await expect.element(card(screen, /^Explain my progression/)).toHaveFocus();
  await expect.element(explain(screen)).toHaveAttribute('aria-expanded', 'true');
  await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'false');
  await userEvent.keyboard('{Escape}');
  await expect.element(explain(screen)).toHaveFocus();
});

test('wide: the pane shows the card, and its ✕ returns to the progression card', async () => {
  const { screen } = await mount(...WIDE);
  const right = () => screen.container.querySelector('[data-pane="right"]')?.textContent;

  await tile(screen, 1).click();
  await expect.element(card(screen, /^Am · vi/)).toHaveFocus();
  expect(right()).toContain('Bar 2 of 4');
  await chip(screen, 'Close pane').click();
  await expect.element(card(screen, /^Explain my progression/)).toBeVisible();
  await expect.element(tile(screen, 1)).toHaveFocus();
  await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'false');
});

test('wide: Explain moves focus to the progression card, which has no ✕', async () => {
  const { screen } = await mount(...WIDE);

  await explain(screen).click();
  await expect.element(card(screen, /^Explain my progression/)).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Close pane' }).elements()).toHaveLength(0);
  await userEvent.keyboard('{Escape}');
  await expect.element(explain(screen)).toHaveFocus();
});

test('wide: the position shows under the row', async () => {
  const { s, screen } = await mount(...WIDE);
  const middle = () => screen.container.querySelector('[data-pane="middle"]')?.textContent;

  expect(middle()).toContain('4 bars');
  await chip(screen, 'Play').click();
  await expect.element(chip(screen, 'Stop')).toBeVisible();
  s.at(IN_BAR_2);
  await expect.element(screen.getByText('Bar 2 of 4 · Am')).toBeVisible();
});

test('compact: + closes the sheet and scrolls the chord buttons into view', async () => {
  const { screen } = await mount();
  const scrolled: Element[] = [];

  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this);
  });
  await tile(screen, 1).click();
  await chip(screen, 'Add a chord').click();
  await expect.element(chip(screen, 'Close sheet')).not.toBeInTheDocument();
  await expect.poll(() => scrolled.map((element) => element.id)).toContain('chord-buttons');
  await expect.element(tile(screen, 1)).toHaveAttribute('aria-expanded', 'false');
});

test('wide: + focuses the first chord button', async () => {
  const { screen } = await mount(...WIDE);

  await chip(screen, 'Add a chord').click();
  await expect.element(chip(screen, 'C · I')).toHaveFocus();
});

test('Undo with a card open closes it and leaves no chord selected', async () => {
  const { screen } = await mount(...WIDE);

  await tile(screen, 1).click();
  await screen.getByRole('button', { name: 'Roll chords' }).click();
  await tile(screen, 0).click();
  await screen.getByRole('button', { name: /^Undo/ }).click();
  await expect.element(card(screen, /^Explain my progression/)).toBeVisible();
  await expect.element(progression(screen)).toHaveLength(LOOP.length);

  for (const item of progression(screen).elements()) {
    await expect.element(item.querySelector('button')).toHaveAttribute('aria-expanded', 'false');
  }
});

/** Whether a tap in the middle of this element reaches it. */
function tappable(element: Element): boolean {
  const box = element.getBoundingClientRect();
  const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);

  return element === hit || element.contains(hit);
}

test.each([
  [393, 852],
  [1024, 768],
])('at %i by %i Move and Remove show as the card opens', async (width, height) => {
  const { screen } = await mount(width, height);

  await tile(screen, 1).click();

  for (const name of ['Move Am · vi earlier', 'Remove Am · vi, chord 2']) {
    await expect.poll(() => tappable(chip(screen, name).element())).toBe(true);
  }
});

test.each([
  [393, 852],
  [1024, 768],
])('at %i by %i a control in the card never takes focus behind the footer', async (w, h) => {
  const { screen } = await mount(w, h);

  await tile(screen, 1).click();
  await expect.element(card(screen, /^Am · vi/)).toHaveFocus();
  const controls = () => [...screen.container.querySelectorAll('[role="tabpanel"] button')];

  await expect.poll(() => controls().length).toBeGreaterThan(0);
  await new Promise((resolve) => setTimeout(resolve, 300));

  const footer = () => chip(screen, 'Remove Am · vi, chord 2').element().closest('.footer');

  for (const control of controls() as HTMLButtonElement[]) {
    control.focus();
    expect(
      control.getBoundingClientRect().bottom,
      control.getAttribute('aria-label') ?? control.textContent,
    ).toBeLessThanOrEqual((footer()?.getBoundingClientRect().top ?? 0) + 1);
  }
});
