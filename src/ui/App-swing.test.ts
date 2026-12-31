import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { FULL_SWING, NO_SWING } from '$core/swing';
import { FASTEST_TEMPO } from '$core/time';
import { STORAGE_KEY } from '$state/saved';
import {
  chooseIn,
  LONGEST,
  memoryStore,
  openKey,
  renderApp,
  setup,
  tapChord,
  widenLetters,
} from './app-fixtures';

afterEach(async () => {
  document.documentElement.style.fontSize = '';
  await page.viewport(414, 896);
});

async function mount(store = memoryStore()) {
  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store });
  const saved = () => (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') as { swing?: number }).swing;

  return { s, screen, saved };
}

test('the key and tempo sheet ends in Swing, which is saved and shown', async () => {
  const { screen, saved } = await mount();

  await openKey(screen);

  const group = screen.getByRole('group', { name: 'Swing', exact: true });
  const meter = screen.getByRole('group', { name: 'Time signature' }).element();

  expect(meter.compareDocumentPosition(group.element())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  await chooseIn(screen, 'Swing', '62%');
  await expect
    .element(group.getByRole('button', { name: '62%' }))
    .toHaveAttribute('aria-pressed', 'true');
  expect(saved()).toBe(FULL_SWING);
  await chooseIn(screen, 'Swing', 'Off');
  expect(saved()).toBe(NO_SWING);
});

test('a swing chosen while playing reaches the player', async () => {
  const { screen, s } = await mount();

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => s.player.isPlaying()).toBe(true);

  const setSequence = vi.spyOn(s.player, 'setSequence');

  await openKey(screen);
  await chooseIn(screen, 'Swing', '62%');
  await expect.poll(() => setSequence.mock.lastCall?.[1].swing).toBe(FULL_SWING);
});

test('wide: the Swing select changes the setting, after the time signature', async () => {
  await page.viewport(1280, 800);

  const { screen, s, saved } = await mount();
  const swing = screen.getByRole('combobox', { name: 'Swing', exact: true });
  const meter = screen.getByRole('combobox', { name: 'Time signature' });

  await tapChord(screen, 'C · I');
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => s.player.isPlaying()).toBe(true);

  const setSequence = vi.spyOn(s.player, 'setSequence');

  (meter.element() as HTMLElement).focus();
  await userEvent.tab();
  await expect.element(swing).toHaveFocus();
  // Space opens a select, and must not stop the loop.
  await userEvent.keyboard(' ');
  expect(s.player.isPlaying()).toBe(true);
  await swing.selectOptions('62%');
  await expect.element(swing).toHaveDisplayValue('62%');
  await expect.element(swing).toHaveFocus();
  expect(saved()).toBe(FULL_SWING);
  await expect.poll(() => setSequence.mock.lastCall?.[1].swing).toBe(FULL_SWING);
});

test('at 1024 the top bar is one line with the longest scale name and 200 BPM', async () => {
  await page.viewport(1024, 768);

  widenLetters();

  const { screen } = await mount(memoryStore(LONGEST));
  const bar = screen.getByRole('heading', { level: 1 }).element().closest('header');

  await expect.element(screen.getByText(`${String(FASTEST_TEMPO)} BPM`)).toBeVisible();
  await expect
    .element(screen.getByRole('combobox', { name: 'Scale' }))
    .toHaveDisplayValue('Natural minor');

  const boxes = [...(bar?.querySelectorAll('h1, select, input, button') ?? [])].map((each) =>
    each.getBoundingClientRect(),
  );

  expect(boxes).toHaveLength(11);

  for (const box of boxes) expect(box.top).toBeCloseTo(boxes[0]?.top ?? 0, 0);

  expect(Math.max(...boxes.map((box) => box.right))).toBeLessThanOrEqual(1024);
});

test('at 320 the five swings stand in one row, each wide enough to tap', async () => {
  await page.viewport(320, 640);
  widenLetters();

  const { screen } = await mount();

  await openKey(screen);

  const group = screen.getByRole('group', { name: 'Swing', exact: true }).element();
  const boxes = [...group.querySelectorAll('button')].map((each) => each.getBoundingClientRect());

  expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);

  for (const box of boxes) expect(box.width).toBeGreaterThanOrEqual(44);

  expect(Math.max(...boxes.map((box) => box.right))).toBeLessThanOrEqual(320);
});

test.each(['150%', '200%'])(
  'at 320 and %s text every swing is at least as wide as its words',
  async (size) => {
    await page.viewport(320, 640);
    document.documentElement.style.fontSize = size;
    widenLetters();

    const { screen } = await mount();

    await openKey(screen);

    const group = screen.getByRole('group', { name: 'Swing', exact: true }).element();

    for (const button of group.querySelectorAll('button')) {
      const words = document.createRange();
      const box = button.getBoundingClientRect();

      words.selectNodeContents(button);
      expect(box.width).toBeGreaterThanOrEqual(words.getBoundingClientRect().width);
      expect(box.right).toBeLessThanOrEqual(320);
    }
  },
);
