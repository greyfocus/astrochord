import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { seededRandom } from '$core/random';
import { DEFAULT_STATE } from '$state/saved';
import { render } from 'vitest-browser-svelte';
import { TEST_CATALOGUE, memoryStore, renderApp, setup, tapChord } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import DetailView from './DetailView.svelte';
import { Reveal } from './reveal.svelte.js';
import { Studio } from './studio.svelte.js';
import { controls } from './conductor-fixtures';
import { counting } from './keeper-fixtures';
import { LoopShelf } from './loop-shelf.svelte.js';

afterEach(async () => {
  await page.viewport(414, 896);
});

function parts() {
  const studio = new Studio(DEFAULT_STATE, () => undefined, TEST_CATALOGUE, seededRandom(1));
  const link = new AudioLink(setup().connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();

  const wired = controls(link, studio, conductor, reveal);
  const shelf = new LoopShelf(studio, null, counting(), wired.actions.takeover);

  return { studio, conductor, reveal, shelf, ...wired };
}

const view = (wide: boolean) => {
  const given = parts();

  return {
    ...given,
    props: {
      studio: given.studio,
      conductor: given.conductor,
      actions: given.actions,
      chooser: given.chooser,
      reveal: given.reveal,
      shelf: given.shelf,
      wide,
    },
  };
};

test('compact with nothing open shows nothing', async () => {
  const screen = await render(DetailView, view(false).props);

  expect(screen.getByRole('heading').elements()).toHaveLength(0);
});

test('opening a detail moves focus to its heading', async () => {
  const { props, reveal } = view(false);
  const screen = await render(DetailView, props);

  reveal.open({ kind: 'key' }, null);
  await expect.element(screen.getByRole('heading', { name: 'Key and tempo' })).toHaveFocus();
  reveal.open({ kind: 'progression' }, null);
  await expect
    .element(screen.getByRole('heading', { name: 'Explain my progression' }))
    .toHaveFocus();
});

test('wide with nothing open shows the progression card with no close button', async () => {
  const screen = await render(DetailView, view(true).props);

  await expect
    .element(screen.getByRole('heading', { name: 'Explain my progression' }))
    .toBeVisible();
  await expect.element(screen.getByText('Add chords to see why they work together.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Close pane' }).elements()).toHaveLength(0);
});

test('wide with the progression card opened still has no close button', async () => {
  const { props, reveal } = view(true);
  const screen = await render(DetailView, props);

  reveal.open({ kind: 'progression' }, null);
  await expect
    .element(screen.getByRole('heading', { name: 'Explain my progression' }))
    .toHaveFocus();
  expect(screen.getByRole('button', { name: 'Close pane' }).elements()).toHaveLength(0);
});

test('clearing from the card leaves focus on its heading', async () => {
  const { props, studio } = view(true);
  const screen = await render(DetailView, props);

  studio.add({ degree: 1, borrowed: false, seventh: false });
  await screen.getByRole('button', { name: 'Clear' }).click();
  await expect
    .element(screen.getByRole('heading', { name: 'Explain my progression' }))
    .toHaveFocus();
});

test('Escape closes the detail and returns focus to what opened it', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const opener = screen.getByRole('button', { name: /▾$/ });

  await opener.click();
  await expect.element(opener).toHaveAttribute('aria-expanded', 'true');
  await expect.element(screen.getByRole('heading', { name: 'Key and tempo' })).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect
    .element(screen.getByRole('heading', { name: 'Key and tempo' }))
    .not.toBeInTheDocument();
  await expect.element(opener).toHaveFocus();
  await expect.element(opener).toHaveAttribute('aria-expanded', 'false');
});

test('the close button returns focus to what opened the sheet', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const opener = screen.getByRole('button', { name: /▾$/ });

  await tapChord(screen, 'C · I');
  await opener.click();
  await screen.getByRole('button', { name: 'Close sheet' }).click();
  await expect.element(opener).toHaveFocus();
});

test.each([
  ['the pane', true],
  ['the sheet', false],
])('Export opens in %s under its heading', async (_where, wide) => {
  const given = view(wide);
  const screen = await render(DetailView, given.props);

  given.reveal.open({ kind: 'export' }, null);

  await expect.element(screen.getByRole('heading', { name: 'Export' })).toHaveFocus();
  await expect.element(screen.getByText('Page to print')).toBeVisible();
});
