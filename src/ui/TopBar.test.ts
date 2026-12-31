import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { seededRandom } from '$core/random';
import { DEFAULT_STATE } from '$state/saved';
import { TEST_CATALOGUE, settle, setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import { Studio } from './studio.svelte.js';
import TopBar from './TopBar.svelte';
import { controls } from './conductor-fixtures';

async function mount(wide: boolean) {
  const s = setup();
  const studio = new Studio(DEFAULT_STATE, () => undefined, TEST_CATALOGUE, seededRandom(1));
  const link = new AudioLink(s.connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();
  const actions = controls(link, studio, conductor, reveal).actions;
  const screen = await render(TopBar, {
    studio,
    conductor,
    actions,
    reveal,
    wide,
    status: 'Sound on.',
    quiet: false,
  });

  return { s, studio, conductor, reveal, screen };
}

test('compact: the name and the key button, which opens and closes the key sheet', async () => {
  const { screen, reveal } = await mount(false);
  const button = screen.getByRole('button', { name: 'C major · 96 · 4/4 ▾' });

  await expect.element(screen.getByRole('heading', { level: 1, name: 'Astrochord' })).toBeVisible();
  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  expect(reveal.detail).toEqual({ kind: 'key' });
  await expect.element(button).toHaveAttribute('aria-expanded', 'true');
  await button.click();
  expect(reveal.detail).toBeNull();
  expect(screen.getByRole('button', { name: 'Play' }).elements()).toHaveLength(0);
});

test('wide: the key and tempo controls change the settings at once', async () => {
  const { screen, studio } = await mount(true);

  await screen.getByRole('combobox', { name: 'Key', exact: true }).selectOptions('E♭');
  await screen.getByRole('combobox', { name: 'Scale', exact: true }).selectOptions('Dorian');
  await screen.getByRole('combobox', { name: 'Time signature' }).selectOptions('6/8');
  await screen.getByRole('combobox', { name: 'Swing' }).selectOptions('54%');
  await screen.getByRole('button', { name: 'Faster' }).click();
  expect(studio.settings).toMatchObject({
    tonic: 3,
    scale: 'dorian',
    meter: '6/8',
    tempo: 97,
    swing: 54,
  });
  expect(screen.getByRole('button', { name: /▾$/ }).elements()).toHaveLength(0);
});

test('wide: Play and the audio status, with no position', async () => {
  const { screen, studio, s } = await mount(true);
  const play = screen.getByRole('button', { name: 'Play' });

  await expect.element(play).toBeDisabled();
  await expect.element(screen.getByText('Sound on.')).toBeVisible();
  studio.add({ degree: 1, borrowed: false, seventh: false });
  await play.click();
  await settle();
  expect(s.player.isPlaying()).toBe(true);
  expect(screen.getByText('1 bar').elements()).toHaveLength(0);
});
