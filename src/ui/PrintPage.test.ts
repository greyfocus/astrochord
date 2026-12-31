import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';

import { printLayout } from '$core/print';
import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import { addressOf } from '$state/address';
import { arrangeLoop } from '$state/arranged';
import type { LoopContent } from '$state/records';

import { widenLetters } from './app-fixtures';
import { cellsOfParts } from './part-cells.js';
import { BALLAD, BOTH_GAPS, THREE_PARTS, hashOf, printPage } from './print-fixtures';

const NONE = 'This page has no loop to show.';
const NEWER = 'This page is from a newer Astrochord. Reload it and try again.';
const HINT = 'For a PDF, choose Save as PDF there. On an iPhone or iPad, use its Share button.';

function layoutOf(content: LoopContent) {
  const { settings, parts } = content;
  const { sequence } = arrangeLoop(content, SYNTH_CATALOGUE);

  const cells = cellsOfParts(parts, settings.meter);

  return printLayout(sequence, settings.meter, cells, settings.swing);
}

const labels = () => [...document.querySelectorAll('.label')].map((el) => el.textContent.trim());

const titlesIn = (svg: Element) => [...svg.querySelectorAll('.title')].map((el) => el.textContent);

test('a strummed ballad: its name, key, rolls and the words on it', async () => {
  const screen = await printPage(hashOf(BALLAD, 'Slow ballad'));

  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Slow ballad');
  await expect.element(screen.getByText('C major · 78 BPM · 4/4')).toBeVisible();
  await expect.element(screen.getByText('C3 is middle C')).toBeVisible();
  await expect.element(screen.getByText(HINT)).toBeVisible();
  await expect
    .element(screen.getByRole('link', { name: 'Back to Astrochord' }))
    .toHaveAttribute('href', './');
  expect(document.title).toBe('Slow ballad');
  expect(labels()).toEqual(['Chords · strummed, a 1/32 note apart']);

  const [svg] = screen.getByRole('img').elements();

  expect(titlesIn(svg as Element)).toEqual(['1 · Am', '2 · F', '3 · C', '4 · G']);
  expect(screen.getByRole('listitem').elements()).toHaveLength(4);
  expect(screen.getByRole('listitem').first().element().textContent).toContain('Bar 1, Am:');
});

test('where short chords take the other gap, both are named', async () => {
  await printPage(hashOf(BOTH_GAPS));

  expect(labels()).toEqual([
    'Chords · strummed, a 1/32 note apart, or a 1/128 note on short chords',
  ]);
});

test('three parts in their order, on two lines, with the arpeggio’s rate and gate', async () => {
  const screen = await printPage(hashOf(THREE_PARTS));
  const rolls = screen.getByRole('img').elements();

  expect(rolls.map((roll) => roll.getAttribute('aria-label'))).toEqual([
    'Chords notes, bars 1 to 4',
    'Arp notes, bars 1 to 4',
    'Bass notes, bars 1 to 4',
    'Chords notes, bars 5 to 8',
    'Arp notes, bars 5 to 8',
    'Bass notes, bars 5 to 8',
  ]);
  expect(labels()).toEqual([
    'Chords',
    'Arp · 1/16T, Short',
    'Bass',
    'Chords',
    'Arp · 1/16T, Short',
    'Bass',
  ]);
});

test.each([
  ['a strummed ballad', BALLAD],
  ['three parts', THREE_PARTS],
])('every mark of the layout is drawn: %s', async (_, content) => {
  const screen = await printPage(hashOf(content));
  const rolls = screen.getByRole('img').elements();
  const laid = layoutOf(content).lines.flatMap((line) => line.rolls);

  expect(rolls).toHaveLength(laid.length);

  for (const [index, roll] of laid.entries()) {
    const drawn = rolls[index] as Element;
    const notes = [...drawn.querySelectorAll('[data-note]')].map((note) => [
      Number(note.getAttribute('data-pitch')),
      Number(note.getAttribute('data-from')),
    ]);

    expect(notes).toEqual(roll.notes.map(({ pitch, from }) => [pitch, from]));
    expect(drawn.querySelectorAll('[data-line]')).toHaveLength(roll.grid.length);
    expect(drawn.querySelectorAll('.key')).toHaveLength(
      layoutOf(content).parts.get(roll.part)?.names.size ?? 0,
    );
  }
});

test.each([
  ['nothing after the #', ''],
  ['an address cut short', hashOf(BALLAD).slice(0, -1)],
  [
    'every part off',
    hashOf({
      ...BALLAD,
      parts: { ...BALLAD.parts, chords: { ...BALLAD.parts.chords, on: false } },
    }),
  ],
])('says there is no loop for %s', async (_, hash) => {
  const screen = await printPage(hash);

  await expect.element(screen.getByText(NONE)).toBeVisible();
  expect(screen.getByRole('img').elements()).toEqual([]);
  expect(screen.getByRole('button').elements()).toEqual([]);
  expect(document.title).toBe('Astrochord');
});

test('says when the address is from a newer version', async () => {
  const json = JSON.stringify({ version: 2 });
  const screen = await printPage(`#${btoa(json).replaceAll('=', '')}`);

  await expect.element(screen.getByText(NEWER)).toBeVisible();
});

test('a changed hash draws its own loop', async () => {
  const screen = await printPage(hashOf(BALLAD, 'Slow ballad'));

  location.hash = addressOf('Other', THREE_PARTS);
  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Other');
  expect(screen.getByRole('img').elements()).toHaveLength(6);
  expect(document.title).toBe('Other');

  location.hash = 'nonsense';
  await expect.element(screen.getByText(NONE)).toBeVisible();
});

test('a name of markup is text', async () => {
  const name = '<img src=x onerror=alert(1)> & "é" 🎹';
  const screen = await printPage(hashOf(BALLAD, name));

  await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent(name);
  expect(document.querySelector('h1 img')).toBeNull();
});

test('at 320px the page does not scroll sideways, and each roll does, by keyboard too', async () => {
  widenLetters();
  await page.viewport(320, 640);

  const screen = await printPage(hashOf(THREE_PARTS, 'W'.repeat(60)));
  const box = screen.getByRole('region', { name: 'Chords notes, bars 1 to 4' }).element();

  expect(document.documentElement.scrollWidth).toBe(320);
  expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
  expect(box.getAttribute('tabindex')).toBe('0');

  for (const control of [screen.getByRole('link'), screen.getByRole('button')]) {
    const { width, height } = control.element().getBoundingClientRect();

    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }

  await page.viewport(414, 896);
});

test('prints by the print window', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
  const screen = await printPage(hashOf(BALLAD));

  await screen.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect(print).toHaveBeenCalledOnce();
});

test.each([
  ['Copied.', () => Promise.resolve()],
  ["Couldn't copy the address.", () => Promise.reject(new Error('refused'))],
])('in a Home Screen app copies the address: %s', async (said, write) => {
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(write);
  const screen = await printPage(hashOf(BALLAD), true);

  await expect.element(screen.getByText('Paste it in Safari to print the page.')).toBeVisible();
  await screen.getByRole('button', { name: 'Copy the address' }).click();
  await expect.element(screen.getByRole('status')).toHaveTextContent(said);
  expect(copy).toHaveBeenCalledWith(location.href);
});

test('reads no storage and makes no sound', async () => {
  const read = vi.spyOn(Storage.prototype, 'getItem');
  const context = vi.spyOn(window, 'AudioContext');

  await printPage(hashOf(THREE_PARTS));

  expect(read).not.toHaveBeenCalled();
  expect(context).not.toHaveBeenCalled();
});

/** Five bars, on two lines, with a swung arpeggio and drums over straight chords. */
const SWUNG: LoopContent = {
  settings: { ...BALLAD.settings, swing: 62 },
  progression: [...BALLAD.progression, ...BALLAD.progression.slice(0, 1)],
  parts: {
    ...BALLAD.parts,
    arp: { ...THREE_PARTS.parts.arp, rate: '1/16', gate: 'long' },
    drums: { ...THREE_PARTS.parts.drums, on: true, beat: 'boom-bap' },
  },
};

const SWUNG_WORDS = 'Swing 62%: enter these on a straight grid and set the same swing.';

test('a swung page says so beside the parts that swing, on each line of bars', async () => {
  const screen = await printPage(hashOf(SWUNG));
  const texts = [...document.querySelectorAll('svg[role="img"]')].map((svg) => [
    svg.getAttribute('data-part'),
    svg.textContent.includes(SWUNG_WORDS),
  ]);

  await expect.element(screen.getByText('C major · 78 BPM · Swing 62% · 4/4')).toBeVisible();
  expect(texts).toEqual([
    ['chords', false],
    ['arp', true],
    ['drums', true],
    ['chords', false],
    ['arp', true],
    ['drums', true],
  ]);
  expect(listStarts('arp')).toEqual(['Swing 62%.', 'Swing 62%.']);
  expect(listStarts('chords').map((text) => text.slice(0, 5))).toEqual(['Bar 1', 'Bar 5']);
});

/** The first entry of each of a part's lists, which follow its rolls. */
function listStarts(part: string): string[] {
  return [...document.querySelectorAll(`svg[data-part="${part}"]`)].map(
    (svg) => svg.parentElement?.nextElementSibling?.firstElementChild?.textContent ?? '',
  );
}

test('the lines of a swung roll stand where its notes are entered', async () => {
  await printPage(hashOf(SWUNG));

  const steps = (part: string) =>
    [...document.querySelectorAll(`svg[data-part="${part}"] line[data-line="step"]`)]
      .slice(0, 2)
      .map((line) => Number(line.getAttribute('x1')));
  const [late, next] = steps('arp');
  const [even, odd] = steps('chords');

  // The first such line is before the second step, which swings; the next is on an eighth.
  expect((late as number) - 31).toBeCloseTo(((even as number) - 31) * 1.24, 3);
  expect(next).toBeCloseTo(odd as number, 3);
});

test('the words beside a part’s name end inside the page, clear of the drums’ samples', async () => {
  await printPage(hashOf(SWUNG));

  for (const svg of document.querySelectorAll<SVGSVGElement>('svg[role="img"]')) {
    const words = [...svg.querySelectorAll<SVGGraphicsElement>('.label, .swing')];
    const samples = [...svg.querySelectorAll<SVGGraphicsElement>('[data-sample], .strength')];

    for (const text of words) {
      const box = text.getBBox();

      expect(box.x + box.width).toBeLessThanOrEqual(svg.viewBox.baseVal.width);

      for (const sample of samples.filter(() => text.classList.contains('swing'))) {
        expect(sample.getBBox().x + sample.getBBox().width).toBeLessThan(box.x);
      }
    }
  }
});
