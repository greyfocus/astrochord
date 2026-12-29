import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import MenuCard from './MenuCard.svelte';

const credited = {
  ...TEST_SOUND_2,
  credit: { author: 'A', source: 'S', licence: 'CC-BY-4.0' },
};

async function mount(empty = false) {
  const onstartagain = vi.fn();
  const onexport = vi.fn();
  const screen = await render(MenuCard, {
    sounds: [TEST_SOUND, credited],
    kept: 0,
    empty,
    onsave: vi.fn(),
    onloops: vi.fn(),
    onexport,
    onstartagain,
  });
  const button = (name: string) => screen.getByRole('button', { name, exact: true });

  return { onstartagain, onexport, screen, button };
}

test('Start again asks to start again', async () => {
  const { onstartagain, button } = await mount();

  await button('Start again').click();
  expect(onstartagain).toHaveBeenCalledOnce();
});

test('Sounds and credits lists each sound with its character and credit', async () => {
  const { screen, button } = await mount();

  await expect.element(button('Sounds and credits')).toHaveAttribute('aria-expanded', 'false');
  await button('Sounds and credits').click();

  const items = screen.getByRole('listitem').elements();

  expect(items.map((item) => [...item.children].map((line) => line.textContent))).toEqual([
    [TEST_SOUND.name, TEST_SOUND.character, 'Made in your browser. Nothing to credit.'],
    [TEST_SOUND_2.name, TEST_SOUND_2.character, 'By A, S, CC-BY-4.0.'],
  ]);
});

test('About Astrochord says what it is and links to the source', async () => {
  const { screen, button } = await mount();

  await button('About Astrochord').click();
  await expect
    .element(
      screen.getByText(
        'Astrochord is a toy for finding chord progressions and ways to play them, made for hobby producers with little music theory. Everything runs in your browser.',
      ),
    )
    .toBeVisible();
  await expect
    .element(screen.getByRole('link', { name: 'Source code on GitHub' }))
    .toHaveAttribute('href', 'https://github.com/greyfocus/Astrochord');
});

test('Export asks for the export card', async () => {
  const { onexport, button } = await mount();

  await button('Export').click();
  expect(onexport).toHaveBeenCalledOnce();
});

test('with no chords Export is disabled, under the one line that says why', async () => {
  const { screen, button } = await mount(true);

  await expect.element(button('Export')).toBeDisabled();
  await expect.element(screen.getByText('Add a chord first.')).toBeVisible();
});
