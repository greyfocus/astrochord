import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { ROLL_PROGRESSION_LABEL } from './preset-copy.js';
import { chip, chooseIn, memoryStore, openKey, renderApp, setup, tapChord } from './app-fixtures';
import type { Screen } from './app-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

async function mount(width: number, height: number) {
  await page.viewport(width, height);

  const s = setup();
  const screen = await renderApp({ connectAudio: s.connectAudio, store: memoryStore() });

  return { s, screen };
}

const layoutOf = (screen: Screen) => screen.container.querySelector('main')?.dataset['layout'];

const pane = (screen: Screen, name: string) => {
  const found = screen.container.querySelector(`[data-pane="${name}"]`);

  if (found === null) throw new Error(`no ${name} pane`);

  return found;
};

const keyButton = (screen: Screen) => screen.getByRole('button', { name: /▾$/ });

const sheet = (screen: Screen) => screen.getByRole('region', { name: 'Key and tempo' });

const keySelect = (screen: Screen) => screen.getByRole('combobox', { name: 'Key', exact: true });

const playButton = (screen: Screen) => screen.getByRole('button', { name: 'Play', exact: true });

const focusOn = (element: Element) => {
  (element as HTMLElement).focus();
  expect(document.activeElement).toBe(element);
};

test('losing the pane with focus in it moves focus to the progression heading', async () => {
  const { screen } = await mount(1280, 800);

  await tapChord(screen, 'C · I');
  pane(screen, 'right').querySelector('button')?.focus();
  await page.viewport(834, 1194);
  await expect.element(screen.getByRole('heading', { name: 'Your progression' })).toHaveFocus();
});

test('focus on the key button follows it to the Key select and back', async () => {
  const { screen } = await mount(834, 1194);

  focusOn(keyButton(screen).element());
  await page.viewport(1194, 834);
  await expect.element(keySelect(screen)).toHaveFocus();
  await page.viewport(834, 1194);
  await expect.element(keyButton(screen)).toHaveFocus();
});

test('focus on Play follows it between the play bar and the top bar', async () => {
  const { screen } = await mount(834, 1194);

  await tapChord(screen, 'C · I');
  focusOn(playButton(screen).element());
  await page.viewport(1194, 834);
  await expect.poll(() => layoutOf(screen)).toBe('wide');
  await expect.element(playButton(screen)).toHaveFocus();
  await page.viewport(834, 1194);
  await expect.poll(() => layoutOf(screen)).toBe('compact');
  await expect.element(playButton(screen)).toHaveFocus();
});

test('other focus that a change of layout removes goes to the progression heading', async () => {
  const { screen } = await mount(1280, 800);

  focusOn(screen.getByRole('button', { name: 'Slower' }).element());
  await page.viewport(834, 1194);
  await expect.element(screen.getByRole('heading', { name: 'Your progression' })).toHaveFocus();
});

test('Escape after a rotation and back returns focus to the new key button', async () => {
  const { screen } = await mount(834, 1194);

  await keyButton(screen).click();
  await page.viewport(1194, 834);
  await expect.element(sheet(screen)).not.toBeInTheDocument();
  await page.viewport(834, 1194);
  await expect.element(sheet(screen)).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(sheet(screen)).not.toBeInTheDocument();
  await expect.element(keyButton(screen)).toHaveFocus();
});

test('wide: Escape leaves alone a key detail that is not shown as one', async () => {
  const { screen } = await mount(834, 1194);

  await keyButton(screen).click();
  await page.viewport(1194, 834);
  await expect.element(keySelect(screen)).toBeVisible();
  focusOn(screen.getByRole('button', { name: 'Faster' }).element());
  await userEvent.keyboard('{Escape}');
  await expect.element(screen.getByRole('button', { name: 'Faster' })).toHaveFocus();
  await page.viewport(834, 1194);
  await expect.element(sheet(screen)).toBeVisible();
});

test.each([
  [320, 568],
  [393, 852],
])('at %i by %i the open sheet leaves Play uncovered', async (width, height) => {
  const { screen } = await mount(width, height);

  await tapChord(screen, 'C · I');
  await keyButton(screen).click();
  await expect.element(sheet(screen)).toBeVisible();

  const play = playButton(screen).element();

  const atPlay = () => {
    const box = play.getBoundingClientRect();

    return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  };

  await expect.poll(atPlay).toBe(play);
  await screen.getByRole('button', { name: 'Expand sheet' }).click();
  await expect.poll(atPlay).toBe(play);
});

test('a control behind the sheet scrolls into view when focused', async () => {
  const { screen } = await mount(393, 852);

  await keyButton(screen).click();
  await expect.element(sheet(screen)).toBeVisible();

  const control = screen
    .getByRole('button', { name: ROLL_PROGRESSION_LABEL })
    .last()
    .element() as HTMLElement;
  const covered = () =>
    control.getBoundingClientRect().bottom - sheet(screen).element().getBoundingClientRect().top;

  control.focus();
  await expect.poll(covered).toBeLessThanOrEqual(0);
});

test('choosing a key applies at once and keeps the numerals', async () => {
  const { screen } = await mount(393, 852);

  for (const chord of ['C · I', 'Am · vi', 'F · IV', 'G · V']) await tapChord(screen, chord);

  await openKey(screen);
  await chooseIn(screen, 'Key', 'B♭');

  for (const [index, chord] of ['B♭ · I', 'Gm · vi', 'E♭ · IV', 'F · V'].entries()) {
    await expect
      .element(chip(screen, `${chord}, chord ${String(index + 1)}`))
      .toHaveTextContent(chord);
  }
});
