import { tick } from 'svelte';
import { afterEach, expect, test } from 'vitest';
import type { Part } from '$core/arrangement';
import { Reveal, rollKey } from './reveal.svelte.js';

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
  expect(reveal.moreOpen).toEqual({ chords: false, arp: false, bass: false, drums: false });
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

test('part details are told apart by their part and side', () => {
  const reveal = new Reveal();

  expect(reveal.isOpen({ kind: 'part', part: 'arp', side: 'notes' })).toBe(false);
  reveal.open({ kind: 'part', part: 'arp', side: 'notes' }, null);
  expect(reveal.isOpen({ kind: 'part', part: 'arp', side: 'notes' })).toBe(true);
  expect(reveal.isOpen({ kind: 'part', part: 'chords', side: 'notes' })).toBe(false);
  expect(reveal.isOpen({ kind: 'part', part: 'arp', side: 'sound' })).toBe(false);
  reveal.toggle({ kind: 'part', part: 'arp', side: 'sound' }, null);
  expect(reveal.detail).toEqual({ kind: 'part', part: 'arp', side: 'sound' });
  reveal.toggle({ kind: 'part', part: 'chords', side: 'notes' }, null);
  expect(reveal.detail).toEqual({ kind: 'part', part: 'chords', side: 'notes' });
});

/** A part's ⤢, standing for the one on its lane. */
function expander(part: Part): HTMLButtonElement {
  const button = focusable();

  button.dataset['focusKey'] = rollKey(part);

  return button;
}

test('the roll opens on a part, switches to another and closes', () => {
  const reveal = new Reveal();

  expect(reveal.roll).toBeNull();
  reveal.openRoll('arp', expander('arp'));
  expect(reveal.roll).toBe('arp');
  reveal.switchRoll('bass');
  expect(reveal.roll).toBe('bass');
  reveal.closeRoll();
  expect(reveal.roll).toBeNull();
});

test('closing the roll focuses the ⤢ of the part last shown', async () => {
  const reveal = new Reveal();
  const [chords, bass] = [expander('chords'), expander('bass')];

  reveal.openRoll('chords', chords);
  reveal.switchRoll('bass');
  reveal.closeRoll();
  await tick();
  expect(document.activeElement).toBe(bass);
});

test('where that lane is hidden, the opener takes focus; where both are, another ⤢', async () => {
  const reveal = new Reveal();
  const [chords, arp, bass] = [expander('chords'), expander('arp'), expander('bass')];

  bass.hidden = true;
  reveal.openRoll('chords', chords);
  reveal.switchRoll('bass');
  reveal.closeRoll();
  await tick();
  expect(document.activeElement).toBe(chords);

  chords.hidden = true;
  reveal.openRoll('chords', chords);
  reveal.switchRoll('bass');
  reveal.closeRoll();
  await tick();
  expect(document.activeElement).toBe(arp);
});

test('with no ⤢ to be seen, the progression heading takes focus', async () => {
  const reveal = new Reveal();
  const heading = focusable('progression-title');
  const opener = expander('arp');

  reveal.openRoll('arp', opener);
  opener.remove();
  reveal.closeRoll();
  await tick();
  expect(document.activeElement).toBe(heading);
});

test('closing a roll that is not open moves no focus', async () => {
  const reveal = new Reveal();

  expander('arp');

  const elsewhere = focusable();

  elsewhere.focus();
  reveal.closeRoll();
  await tick();
  expect(document.activeElement).toBe(elsewhere);
});

test('the roll leaves the open detail and its kept bar as they were', () => {
  const reveal = new Reveal();

  reveal.open({ kind: 'part', part: 'arp', side: 'notes' }, null);
  reveal.keptBar = 2;
  reveal.openRoll('chords', expander('chords'));
  reveal.switchRoll('bass');
  reveal.closeRoll();
  expect(reveal.detail).toEqual({ kind: 'part', part: 'arp', side: 'notes' });
  expect(reveal.keptBar).toBe(2);
});
