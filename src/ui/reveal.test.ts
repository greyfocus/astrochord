import { afterEach, expect, test } from 'vitest';
import { Reveal } from './reveal.svelte.js';

afterEach(() => {
  document.body.replaceChildren();
});

function focusable(id?: string): HTMLButtonElement {
  const button = document.createElement('button');

  if (id !== undefined) button.id = id;
  document.body.append(button);

  return button;
}

test('starts with nothing open and the first choices of a visit', () => {
  const reveal = new Reveal();

  expect(reveal.detail).toBeNull();
  expect(reveal.chordTab).toBe('next');
  expect(reveal.tileTapped).toBe(false);
  expect(reveal.laneTapped).toBe(false);
  expect(reveal.moreOpen).toEqual({ chords: false, arp: false, bass: false });
  expect(reveal.presetStyle).toBe('pop');
});

test('closing returns focus to what opened the detail', () => {
  const reveal = new Reveal();
  const opener = focusable();

  focusable().focus();
  reveal.open({ kind: 'key' }, opener);
  expect(reveal.detail).toEqual({ kind: 'key' });
  reveal.close();
  expect(reveal.detail).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('with the opener gone, focus goes to the progression heading', () => {
  const reveal = new Reveal();
  const heading = focusable('progression-title');
  const opener = focusable();

  reveal.open({ kind: 'key' }, opener);
  opener.remove();
  reveal.close();
  expect(document.activeElement).toBe(heading);
});

test('an opener that was built anew is found again by its focus key', () => {
  const reveal = new Reveal();
  const opener = focusable();

  focusable('progression-title');
  opener.dataset['focusKey'] = 'key';
  reveal.open({ kind: 'key' }, opener);
  opener.remove();

  const rebuilt = focusable();

  rebuilt.dataset['focusKey'] = 'key';
  reveal.close();
  expect(document.activeElement).toBe(rebuilt);
});

test('closing with nothing open moves no focus', () => {
  const reveal = new Reveal();

  focusable('progression-title');
  const elsewhere = focusable();

  elsewhere.focus();
  reveal.close();
  expect(document.activeElement).toBe(elsewhere);
});

test('toggle opens a detail and closes it when it is the open one', () => {
  const reveal = new Reveal();

  reveal.toggle({ kind: 'key' }, null);
  expect(reveal.isOpen({ kind: 'key' })).toBe(true);
  reveal.toggle({ kind: 'menu' }, null);
  expect(reveal.detail).toEqual({ kind: 'menu' });
  reveal.toggle({ kind: 'menu' }, null);
  expect(reveal.detail).toBeNull();
});

test('part details are told apart by their part', () => {
  const reveal = new Reveal();

  expect(reveal.isOpen({ kind: 'part', part: 'arp' })).toBe(false);
  reveal.open({ kind: 'part', part: 'arp' }, null);
  expect(reveal.isOpen({ kind: 'part', part: 'arp' })).toBe(true);
  expect(reveal.isOpen({ kind: 'part', part: 'chords' })).toBe(false);
  reveal.toggle({ kind: 'part', part: 'chords' }, null);
  expect(reveal.detail).toEqual({ kind: 'part', part: 'chords' });
});
