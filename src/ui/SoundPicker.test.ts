import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { BIG_SOUND } from './conductor-fixtures';
import type { SoundLoad } from './sound-chooser.svelte.js';
import SoundPicker from './SoundPicker.svelte';
import './Theme.svelte';

function props(load: SoundLoad | null = null, isLoaded = vi.fn(() => false)) {
  return {
    sound: TEST_SOUND_2,
    sounds: [TEST_SOUND, TEST_SOUND_2, BIG_SOUND],
    load,
    isLoaded,
    onchoose: vi.fn(),
    oncancel: vi.fn(),
    onretry: vi.fn(),
  };
}

type Screen = Awaited<ReturnType<typeof render>>;

const toggle = (screen: Screen) => screen.getByRole('button', { name: 'Sound: Second test sound' });
const row = (screen: Screen, name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) });
const loading = (fraction: number): SoundLoad => ({
  sound: BIG_SOUND.id,
  status: 'loading',
  fraction,
});
const failed: SoundLoad = { sound: BIG_SOUND.id, status: 'failed', fraction: 0.4 };

test('closed until tapped, then one row per sound with the current one marked', async () => {
  const given = props();
  const screen = await render(SoundPicker, given);

  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('listitem').elements()).toHaveLength(0);
  await toggle(screen).click();
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('listitem').elements()).toHaveLength(3);
  await expect.element(row(screen, 'Second test sound')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(row(screen, 'Test sound')).toHaveAttribute('aria-pressed', 'false');
  await expect.element(row(screen, 'Test sound')).toMatchTextContent(/For tests\./);
  await row(screen, 'Big sound').click();
  expect(given.onchoose).toHaveBeenCalledWith(BIG_SOUND);
});

test('a sound to download shows its size until it is loaded, one built in none', async () => {
  const screen = await render(SoundPicker, props());

  await toggle(screen).click();
  await expect.element(row(screen, 'Big sound')).toMatchTextContent(/4\.2 MB/);
  await expect.element(row(screen, 'Test sound')).not.toHaveTextContent('MB');
  await screen.rerender(
    props(
      null,
      vi.fn(() => true),
    ),
  );
  await expect.element(row(screen, 'Big sound')).not.toHaveTextContent('MB');
});

test('a load shows how far it is in its row, with Cancel', async () => {
  const given = props(loading(0.4));
  const screen = await render(SoundPicker, given);

  // A load under way is in sight without opening the list.
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'true');
  await expect.element(screen.getByRole('listitem').nth(2)).toMatchTextContent(/Loading · 40%/);
  await screen.getByRole('button', { name: 'Cancel' }).click();
  expect(given.oncancel).toHaveBeenCalledTimes(1);
});

test('a failed load says so in its row and offers Try again', async () => {
  const given = props(failed);
  const screen = await render(SoundPicker, given);

  await expect
    .element(screen.getByRole('listitem').nth(2))
    .toMatchTextContent("Couldn't load. Check your connection and try again.");
  await screen.getByRole('button', { name: 'Try again' }).click();
  expect(given.onretry).toHaveBeenCalledTimes(1);
});

test('when Cancel or Try again goes, its row takes the focus', async () => {
  const screen = await render(SoundPicker, props(loading(0.4)));
  const cancel = () => screen.getByRole('button', { name: 'Cancel' });

  cancel().element().focus();
  await screen.rerender(props(loading(0.8)));
  await expect.element(cancel()).toHaveFocus();
  await screen.rerender(props(null));
  await expect.element(row(screen, 'Big sound')).toHaveFocus();
  await screen.rerender(props(failed));
  screen.getByRole('button', { name: 'Try again' }).element().focus();
  await screen.rerender(props(loading(0)));
  await expect.element(row(screen, 'Big sound')).toHaveFocus();
});

test('focus elsewhere stays put when a load ends', async () => {
  const screen = await render(SoundPicker, props(loading(0.4)));

  toggle(screen).element().focus();
  await screen.rerender(props(null));
  await expect.element(toggle(screen)).toHaveFocus();
});

test('every control is at least a touch target', async () => {
  const screen = await render(SoundPicker, props(loading(0.4)));

  for (const button of screen.getByRole('button').elements()) {
    expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  }
});

test('one status region, there before any load, says when a load starts and ends', async () => {
  const screen = await render(SoundPicker, props());
  const region = screen.getByRole('status');

  // Outside the list, so it is there while the list is closed.
  await expect.element(region).toBeInTheDocument();
  await expect.element(region).toHaveTextContent('');
  await screen.rerender(props(loading(0.1)));
  await expect.element(region).toHaveTextContent('Loading Big sound.');
  await screen.rerender(props(loading(0.8)));
  await expect.element(region).toHaveTextContent('Loading Big sound.');
  await screen.rerender(props(failed));
  await expect
    .element(region)
    .toHaveTextContent("Couldn't load. Check your connection and try again.");
  await screen.rerender(props(loading(0)));
  await screen.rerender({
    ...props(
      null,
      vi.fn(() => true),
    ),
    sound: BIG_SOUND,
  });
  await expect.element(region).toHaveTextContent('Big sound is ready.');
  expect(screen.getByRole('status').elements()).toHaveLength(1);
});

test('a load that is cancelled is not said to be ready', async () => {
  const screen = await render(SoundPicker, props());

  await screen.rerender(props(loading(0.4)));
  await screen.rerender(props());
  await expect.element(screen.getByRole('status')).toHaveTextContent('');
});

test('how far a load is has the progressbar role', async () => {
  const screen = await render(SoundPicker, props(loading(0.4)));
  const bar = screen.getByRole('progressbar', { name: 'Loading Big sound' });

  await expect.element(bar).toHaveAttribute('aria-valuenow', '40');
  await expect.element(bar).toHaveTextContent('Loading · 40%');
});

test('the closed row shows a running or failed load', async () => {
  const screen = await render(SoundPicker, props(loading(0.4)));
  const closed = () => screen.getByRole('button', { name: /^Sound:/ });

  await expect.element(closed()).not.toHaveTextContent('Loading');
  await closed().click();
  await expect.element(closed()).toHaveAccessibleName('Sound: Second test sound · Loading · 40%');
  await expect.element(closed()).toMatchTextContent('Second test sound · Loading · 40%');
  await screen.rerender(props(failed));
  await expect.element(closed()).toMatchTextContent("Second test sound · Couldn't load");
});

test('cancelling the download of the part\u2019s own sound does not say it is ready', async () => {
  const own = { ...props(), sound: BIG_SOUND };
  const screen = await render(SoundPicker, own);

  await screen.rerender({ ...own, load: loading(0.4) });
  await screen.rerender(own);
  await expect.element(screen.getByRole('status')).toHaveTextContent('');
});

test('the sounds hang from the field, over what is below it, under the label Sound', async () => {
  const screen = await render(SoundPicker, props());
  const field = toggle(screen).element();
  const box = field.parentElement as HTMLElement;

  await expect.element(screen.getByText('Sound', { exact: true })).toBeVisible();
  expect(field.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  const closed = box.getBoundingClientRect().height;

  await toggle(screen).click();

  const list = screen.getByRole('list', { name: 'Sound', exact: true }).element();

  expect(box.contains(list)).toBe(true);
  expect(box.getBoundingClientRect().height).toBe(closed);
  expect(list.getBoundingClientRect().top).toBeGreaterThan(box.getBoundingClientRect().bottom);
  expect(list.getBoundingClientRect().top).toBeLessThan(box.getBoundingClientRect().bottom + 5);
  expect(getComputedStyle(box).borderTopStyle).toBe('solid');
  expect(getComputedStyle(field).borderTopWidth).toBe('0px');
});

test('a sound that is ready closes the list and gives the field the focus', async () => {
  const given = props();
  const screen = await render(SoundPicker, given);

  await toggle(screen).click();
  await row(screen, 'Test sound').click();
  expect(given.onchoose).toHaveBeenCalledWith(TEST_SOUND);
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
  await expect.element(toggle(screen)).toHaveFocus();
});

test('a tap outside the list closes it, and Escape closes nothing else', async () => {
  const onkeydown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
  const screen = await render(SoundPicker, props());

  window.addEventListener('keydown', onkeydown);
  await toggle(screen).click();
  await userEvent.keyboard('{Escape}');
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
  await expect.element(toggle(screen)).toHaveFocus();
  expect(onkeydown).toHaveLastReturnedWith(true);
  // With the list closed it is the page's.
  await userEvent.keyboard('{Escape}');
  expect(onkeydown).toHaveLastReturnedWith(false);
  window.removeEventListener('keydown', onkeydown);

  await toggle(screen).click();
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
});

test('the focus leaving the list closes it, but not for Play', async () => {
  const screen = await render(SoundPicker, props());
  const outside = document.createElement('button');
  const play = document.createElement('div');

  play.className = 'play';
  play.innerHTML = '<button>Play</button>';
  screen.container.append(play, outside);
  await toggle(screen).click();
  row(screen, 'Big sound').element().focus();
  play.querySelector('button')?.focus();
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'true');
  // On from Play, it is left for good.
  outside.focus();
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
  expect(document.activeElement).toBe(outside);
  await toggle(screen).click();
  play.querySelector('button')?.focus();
  // Escape at Play closes the list, and only the list.
  await userEvent.keyboard('{Escape}');
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'false');
  await expect.element(toggle(screen)).toHaveFocus();
});

test('Escape in a dialog opened over the list is the dialog’s, and a heading’s focus is no leaving', async () => {
  const screen = await render(SoundPicker, props());
  const dialog = document.createElement('dialog');
  const heading = document.createElement('h2');

  heading.tabIndex = -1;
  dialog.innerHTML = '<button>Close</button>';
  screen.container.append(heading, dialog);
  await toggle(screen).click();
  heading.focus();
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'true');

  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

  dialog.querySelector('button')?.dispatchEvent(escape);
  expect(escape.defaultPrevented).toBe(false);
  await expect.element(toggle(screen)).toHaveAttribute('aria-expanded', 'true');
});
