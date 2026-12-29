import { render } from 'vitest-browser-svelte';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { LOOPS_KEY } from '$state/loops';
import type { KeyValueStore } from '$state/saved';

import { memoryStore } from './app-fixtures';
import { backupOf, DAMAGED, found, full, listText, NO_ROOM, shelfOn } from './loop-shelf-fixtures';
import LoopsCard from './LoopsCard.svelte';
import {
  button,
  frames,
  keptLoop,
  NEWER,
  rowNames,
  storeWith,
  timesSaid,
} from './loops-page-fixtures';

const NOT_LOOPS = 'That file has no Astrochord loops.';
const NEWER_FILE = 'That file is from a newer Astrochord. Reload the page and try again.';
const NO_FILE = "Couldn't make the file. Try again.";

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'canShare');
  Reflect.deleteProperty(navigator, 'share');
});

/** A phone or tablet whose browser can share, answering as `share` does. */
function phone(share: () => Promise<void>) {
  const media = window.matchMedia.bind(window);
  const shared = vi.fn(share);

  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : media(query),
  );
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  Object.defineProperty(navigator, 'share', { configurable: true, value: shared });

  return shared;
}

async function card(store: KeyValueStore = memoryStore()) {
  const page = shelfOn(store);
  const onfocusheading = vi.fn();
  const screen = await render(LoopsCard, { shelf: page.shelf, empty: false, onfocusheading });
  const input = found(screen.container.querySelector<HTMLInputElement>('input[type="file"]'));
  const choose = (contents: BlobPart, name = 'loops.json') =>
    userEvent.upload(input, new File([contents], name));

  return { ...page, screen, input, choose, onfocusheading };
}

/** The downloads asked for, none of which the test browser makes. */
function downloads() {
  const asked: string[] = [];

  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    asked.push(this.download);
  });

  return asked;
}

test('there is nothing to back up with no loop, or with none that can be read', async () => {
  const { screen } = await card();

  await expect.element(button(screen, 'Back up to a file')).toBeDisabled();
  await expect.element(button(screen, 'Restore from a file')).toBeEnabled();
  await screen.unmount();

  const store = memoryStore();

  store.setItem(LOOPS_KEY, listText([{ id: 'x' }]));

  const unread = await card(store);

  await expect.element(button(unread.screen, 'Back up to a file')).toBeDisabled();
});

test('the file input takes backups and is out of the tab order', async () => {
  const { input, screen } = await card();

  expect(input.accept).toBe('.json,application/json');
  expect(input.checkVisibility()).toBe(false);
  (button(screen, 'Restore from a file').element() as HTMLElement).focus();
  await userEvent.tab({ shift: true });
  expect(document.activeElement).not.toBe(input);
  await userEvent.tab();
  await userEvent.tab();
  expect(document.activeElement).not.toBe(input);
});

test('Restore opens the file window and keeps the focus', async () => {
  const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
  const { screen, input } = await card();

  await button(screen, 'Restore from a file').click();

  expect(opened.mock.contexts).toEqual([input]);
  await expect.element(button(screen, 'Restore from a file')).toHaveFocus();
});

test('a backup downloads a file of the day and says how many loops it holds', async () => {
  const asked = downloads();
  const { screen } = await card(storeWith(keptLoop('One')));

  await button(screen, 'Back up to a file').click();

  await expect.element(screen.getByText('Backed up 1 loop.')).toBeVisible();
  expect(asked).toEqual(['astrochord-loops-2026-12-29.json']);
  await expect.element(button(screen, 'Back up to a file')).toHaveFocus();
});

test('a backup that cannot be made says so', async () => {
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    throw new Error('no');
  });

  const { screen } = await card(storeWith(keptLoop('One')));

  await button(screen, 'Back up to a file').click();
  await expect.element(screen.getByText(NO_FILE)).toBeVisible();
});

test('a list that another tab has emptied gives no file, and the heading takes focus', async () => {
  const asked = downloads();
  const store = storeWith(keptLoop('One'));
  const { screen, onfocusheading } = await card(store);

  store.setItem(LOOPS_KEY, listText([]));
  await button(screen, 'Back up to a file').click();

  await expect.element(button(screen, 'Back up to a file')).toBeDisabled();
  expect(asked).toEqual([]);
  await expect.poll(() => onfocusheading.mock.calls.length).toBe(1);
});

test('a restore says what it added, and takes the same file again', async () => {
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
  const { screen, choose, shelf } = await card();
  const backup = backupOf(80, 90);

  await choose(backup);
  await expect.element(screen.getByText('Added 2 loops.')).toBeVisible();
  expect(rowNames(screen)).toHaveLength(2);
  expect(scrolled.mock.contexts).toContain(screen.getByText('Added 2 loops.').element());

  await choose(backup);
  await expect.element(screen.getByText('Added 0 loops. 2 were here already.')).toBeVisible();
  expect(shelf.loops).toHaveLength(2);
});

test('each choice empties the input, so that the same file can be chosen again', async () => {
  const { screen, choose, input } = await card();

  await choose(backupOf(80));
  await expect.element(screen.getByText('Added 1 loop.')).toBeVisible();
  expect(input.value).toBe('');
});

test('a choice clears the old notice, so that the same words are said anew', async () => {
  const { screen, choose } = await card();
  const backup = backupOf(80);
  const again = 'Added 0 loops. 1 was here already.';

  await choose(backup);
  await choose(backup);
  await expect.element(screen.getByText(again)).toBeVisible();

  const seen = frames(screen.container);

  await choose(backup);
  await expect.poll(() => seen.includes('')).toBe(true);
  await expect.poll(() => seen.at(-1)).toBe(again);
});

test('a backup clears the old notice, so that the same words are said anew', async () => {
  downloads();

  const { screen } = await card(storeWith(keptLoop('One')));

  await button(screen, 'Back up to a file').click();
  await expect.element(screen.getByText('Backed up 1 loop.')).toBeVisible();

  const seen = frames(screen.container);

  await button(screen, 'Back up to a file').click();
  await expect.poll(() => seen.includes('')).toBe(true);
  await expect.poll(() => seen.at(-1)).toBe('Backed up 1 loop.');
});

test('the old notice goes and the share is asked for in the tap itself', async () => {
  const share = phone(() => new Promise<void>(() => undefined));
  const { screen, shelf } = await card(storeWith(keptLoop('One')));

  shelf.say('Old news.');
  (button(screen, 'Back up to a file').element() as HTMLElement).click();

  expect(share).toHaveBeenCalledOnce();
  expect(shelf.notice).toBeNull();
});

test('a share closed without sharing says nothing and downloads nothing', async () => {
  const asked = downloads();
  const share = phone(() => Promise.reject(new DOMException('closed', 'AbortError')));
  const { screen, shelf } = await card(storeWith(keptLoop('One')));
  const said = vi.spyOn(shelf, 'say');

  await button(screen, 'Back up to a file').click();
  await expect.poll(() => share.mock.calls.length).toBe(1);
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(said.mock.calls).toEqual([['']]);
  expect(shelf.notice).toBeNull();
  expect(asked).toEqual([]);
});

test('a share closed without sharing does not say the damaged notice again', async () => {
  const share = phone(() => Promise.reject(new DOMException('closed', 'AbortError')));
  const store = memoryStore();

  store.setItem(LOOPS_KEY, 'no list');

  const { screen } = await card(store);

  // Saving sets the damaged list aside, which the notice then says.
  await button(screen, 'Save this loop').click();
  await expect.poll(() => screen.container.querySelector('.notice')?.textContent).toBe(DAMAGED);

  const seen = frames(screen.container);

  await button(screen, 'Back up to a file').click();
  await expect.poll(() => share.mock.calls.length).toBe(1);
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(seen).not.toContain('');
  expect(seen.at(-1)).toBe(DAMAGED);
});

test('a second tap while the share is open is ignored, and a later one is not', async () => {
  const asked = downloads();
  const open: (() => void)[] = [];
  const share = phone(() => new Promise<void>((resolve) => open.push(resolve)));
  const { screen } = await card(storeWith(keptLoop('One')));
  const backUp = button(screen, 'Back up to a file');

  await backUp.click();
  await backUp.click();
  expect(share).toHaveBeenCalledOnce();

  open[0]?.();
  await expect.element(screen.getByText('Backed up 1 loop.')).toBeVisible();
  await backUp.click();
  expect(share).toHaveBeenCalledTimes(2);
  expect(asked).toEqual([]);
});

test('the file made is JSON of the day, whose text restores', async () => {
  const made = vi.spyOn(URL, 'createObjectURL');
  const { screen } = await card(storeWith(keptLoop('One'), keptLoop('Two', 2)));

  downloads();
  await button(screen, 'Back up to a file').click();
  await expect.element(screen.getByText('Backed up 2 loops.')).toBeVisible();

  const file = found(made.mock.calls[0]?.[0]) as File;
  const other = shelfOn(memoryStore());

  expect(file.name).toBe('astrochord-loops-2026-12-29.json');
  expect(file.type).toBe('application/json');
  other.shelf.restore(await file.text());
  expect(other.shelf.loops.map(({ name }) => name)).toEqual(['Two', 'One']);
});

test.each([
  ['a picture', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), NOT_LOOPS],
  ['an empty file', '', NOT_LOOPS],
  ['a file from a newer version', listText([], 2), NEWER_FILE],
])('%s is refused with its message', async (_, contents: BlobPart, message) => {
  const { screen, choose } = await card();

  await choose(contents);
  await expect.element(screen.getByText(message)).toBeVisible();
});

test('a file that cannot be read counts as not a backup', async () => {
  vi.spyOn(Blob.prototype, 'text').mockRejectedValue(new Error('gone'));

  const { screen, choose } = await card();

  await choose('{}');
  await expect.element(screen.getByText(NOT_LOOPS)).toBeVisible();
});

test('a restore with no room says so and adds nothing', async () => {
  const { screen, choose } = await card(full(memoryStore()));

  await choose(backupOf(80));
  await expect.element(screen.getByText(NO_ROOM)).toBeVisible();
  expect(rowNames(screen)).toEqual([]);
});

test('over a newer list a restore says only what the list says already', async () => {
  const store = memoryStore();

  store.setItem(LOOPS_KEY, listText([], 2));

  const { screen, choose, shelf } = await card(store);
  const restore = vi.spyOn(shelf, 'restore');

  await choose(backupOf(80));
  await expect.poll(() => restore.mock.calls.length).toBe(1);
  await expect.element(screen.getByText(NEWER)).toBeVisible();
  expect(timesSaid(screen, NEWER)).toBe(1);
  expect(screen.container.textContent).not.toContain('Added');
  expect(store.getItem(LOOPS_KEY)).toBe(listText([], 2));
});
