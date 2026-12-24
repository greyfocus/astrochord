import { render } from 'vitest-browser-svelte';
import { afterEach, expect, test } from 'vitest';
import type { NoteEvent } from '$core/arrangement';
import { midi } from '$core/theory';
import { position, stepCount } from '$core/time';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import RollScroller from './RollScroller.svelte';
import { NEAR, box, inside, middle, mount, propsOf, shownIn } from './roll-fixtures';

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

test.each<Meter>(['4/4', '3/4', '6/8'])(
  'places each note by start, length, pitch in %s',
  async (meter) => {
    const roll = await mount({ meter });
    const { keys, sw } = roll.sizes();
    const events = roll.props.sequence.events;

    expect(sw).toBeGreaterThan(17);
    expect(roll.all('[data-note]')).toHaveLength(events.length);

    for (const [index, note] of roll.all('[data-note]').entries()) {
      const event = events[index] as NoteEvent;
      const key = roll.one(`.key[data-pitch="${String(event.pitch)}"]`);

      expect(Math.abs(box(note).left - keys.right - event.start * sw)).toBeLessThanOrEqual(NEAR);
      expect(Math.abs(box(note).width - (event.length * sw - 1))).toBeLessThanOrEqual(NEAR);
      expect(Math.abs(middle(note) - middle(key))).toBeLessThanOrEqual(NEAR);
    }
  },
);

test('notes shorter than a step are that short', async () => {
  const roll = await mount({
    parts: { arp: { ...DEFAULT_PARTS.arp, on: true, gate: 'short', rate: '1/16' } },
  });
  const { sw } = roll.sizes();

  for (const note of roll.all('[data-note]')) {
    expect(Math.abs(box(note).width - (sw / 4 - 1))).toBeLessThanOrEqual(NEAR);
  }
});

test('keys in use are named in bold, an unused C too, others not', async () => {
  const roll = await mount({ degrees: [5] });
  const used = new Set(roll.props.sequence.events.map((event) => event.pitch));
  const keys = roll.all('.key');

  expect(used.has(midi(72))).toBe(false);

  for (const key of keys) {
    const pitch = midi(Number(key.dataset['pitch']));
    const text = key.textContent.trim();
    const weight = Number(getComputedStyle(key).fontWeight);

    if (used.has(pitch)) {
      expect(text).toMatch(/^[A-G][♯♭]?\d$/);
      expect(weight).toBeGreaterThanOrEqual(700);
    } else if (pitch % 12 === 0) {
      expect(text).toMatch(/^C\d$/);
      expect(weight).toBeLessThan(700);
    } else {
      expect(text).toBe('');
    }
  }

  expect(
    keys.some(
      (key) => !used.has(midi(Number(key.dataset['pitch']))) && key.textContent.trim() !== '',
    ),
  ).toBe(true);
});

test('rows of black keys have another background', async () => {
  const roll = await mount();
  const rows = roll.all('[data-row]').map((row) => ({
    black: [1, 3, 6, 8, 10].includes(Number(row.dataset['row']) % 12),
    background: getComputedStyle(row).backgroundColor,
  }));
  const of = (black: boolean) =>
    new Set(rows.filter((r) => r.black === black).map((r) => r.background));

  expect([of(true).size, of(false).size]).toEqual([1, 1]);
  expect([...of(true)]).not.toEqual([...of(false)]);
});

test.each<[Meter, number]>([
  ['4/4', 4],
  ['3/4', 3],
  ['6/8', 6],
])('the ruler numbers bars and counts in %s', async (meter, counts) => {
  const roll = await mount({ meter });
  const bar = roll.one('[data-bar="0"]');
  const labels = [...bar.querySelectorAll('[data-count]')].map((count) => count.textContent.trim());

  expect(bar.querySelector('.title')?.textContent.trim()).toBe('1 · C');
  expect(labels).toEqual(Array.from({ length: counts }, (_, i) => `1.${String(i + 1)}`));
});

test('a bar half scrolled away keeps its title, right of the keyboard', async () => {
  const roll = await mount();
  const { sw } = roll.sizes();

  roll.scroller.scrollLeft = 8 * sw;

  const title = roll.one('[data-bar="0"] .title');

  await expect
    .poll(() => Math.abs(box(title).left - box(roll.one('.key')).right))
    .toBeLessThanOrEqual(NEAR);
});

test.each<[Meter, number, number, number | null]>([
  ['4/4', 16, 4, null],
  ['3/4', 12, 4, null],
  ['6/8', 12, 2, 6],
])('draws bar, count and step lines at their steps in %s', async (meter, size, count, half) => {
  const roll = await mount({ meter });
  const stepsOf = (kind: string) =>
    [...(roll.one(`path[data-line="${kind}"]`).getAttribute('d') ?? '').matchAll(/M(\d+) /g)].map(
      (match) => Number(match[1]),
    );
  const all = Array.from({ length: roll.props.sequence.length }, (_, at) => at);
  const bars = all.filter((at) => at % size === 0);
  const halves = all.filter((at) => at % size === half);
  const strong = new Set([...bars, ...halves]);
  const counts = all.filter((at) => at % count === 0 && !strong.has(at));

  expect(stepsOf('bar')).toEqual(bars);
  expect(stepsOf('half')).toEqual(halves);
  expect(stepsOf('count')).toEqual(counts);
  expect(stepsOf('step')).toEqual(all.filter((at) => at % count !== 0));
});

test('every count label shows whole at the usual text size', async () => {
  const roll = await mount();
  const counts = roll.all('[data-count]');

  expect(counts).toHaveLength(16);

  for (const count of counts) {
    const label = count.querySelector('.name') as Element;

    expect(shownIn(label, count)).toBe(true);
    expect(inside(label, count)).toBe(true);
  }
});

test('in 6/8 the line at the fourth count is stronger than the others', async () => {
  const roll = await mount({ meter: '6/8' });
  const width = (kind: string) =>
    Number.parseFloat(getComputedStyle(roll.one(`path[data-line="${kind}"]`)).strokeWidth);

  expect(roll.one('path[data-line="half"]').getAttribute('d')).toMatch(/^M6 /);
  expect(width('half')).toBeGreaterThan(width('count'));
  expect(width('bar')).toBeGreaterThanOrEqual(width('half'));
});

test('large text: ruler labels keep apart and whole, key names stay in keys', async () => {
  document.documentElement.style.fontSize = '200%';

  const degrees = [1, 4, 5, 6, 1, 4, 5, 6, 1, 4, 5, 6, 1, 4, 5, 6] as const;
  // Wide enough that some counts have room in every machine's font, and narrow enough that not all.
  const roll = await mount({ degrees, meter: '6/8', width: 360 });

  await expect.poll(() => box(roll.one('[data-bar]')).width).toBeGreaterThan(100);

  const shown = roll
    .all('[data-count]')
    .filter((count) => shownIn(count.querySelector('.name') as Element, count))
    .map((count) => count.querySelector('.name') as HTMLElement);
  const titles = roll.all('.title');

  expect(titles).toHaveLength(16);
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.length).toBeLessThan(roll.all('[data-count]').length);

  for (const label of shown) expect(inside(label, label.parentElement as Element)).toBe(true);

  for (const title of titles)
    expect(inside(title, title.closest('[data-bar]') as Element)).toBe(true);

  const boxes = [...shown, ...titles].map(box);

  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      const overlap =
        a.right > b.left + NEAR &&
        b.right > a.left + NEAR &&
        a.bottom > b.top + NEAR &&
        b.bottom > a.top + NEAR;

      expect(overlap).toBe(false);
    }
  }

  for (const key of roll.all('.key')) {
    const label = key.querySelector('.label');

    if (label) expect(inside(label, key)).toBe(true);
  }
});

test('the ruler stays at the top and the keyboard at the left while scrolling', async () => {
  const roll = await mount({
    parts: { arp: { ...DEFAULT_PARTS.arp, on: true, octaves: 3 } },
    height: 200,
  });
  const frame = () => box(roll.scroller);
  const ruler = roll.one('[data-bar="1"]');
  const top = box(ruler).top;

  roll.scroller.scrollTop = 100;
  await expect.poll(() => roll.scroller.scrollTop).toBeGreaterThan(0);
  expect(box(ruler).top).toBeCloseTo(top, 0);

  roll.scroller.scrollLeft = 200;
  await expect.poll(() => box(roll.one('.key')).left - frame().left).toBeCloseTo(0, 0);
});

test('the playhead shows only while playing, at its place', async () => {
  const stopped = await mount();

  expect(stopped.all('.playhead')).toHaveLength(0);

  await stopped.screen.unmount();

  const roll = await mount({ at: 8 });
  const count = roll.one('[data-bar="0"] [data-count="3"]');

  expect(Math.abs(box(roll.one('.playhead')).left - box(count).left)).toBeLessThanOrEqual(NEAR);
});

test('notes that stay keep their elements when the position moves', async () => {
  const roll = await mount({ at: 0 });
  const before = roll.all('[data-note]');

  await roll.screen.rerender({ ...roll.props, position: position(5) });

  expect(roll.all('[data-note]').every((note, i) => note === before[i])).toBe(true);
});

test('its scroller is a named region that takes focus, the drawing hidden', async () => {
  const roll = await mount();

  expect(roll.scroller.getAttribute('role')).toBe('region');
  expect(roll.scroller.getAttribute('aria-label')).toBe('Arp notes, drawn');
  expect(roll.scroller.tabIndex).toBe(0);
  expect(roll.scroller.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
});

test('a part with no notes draws none', async () => {
  const screen = await render(RollScroller, propsOf({ degrees: [] }));

  expect(screen.container.querySelectorAll('[data-note], .key')).toHaveLength(0);
});

test('a phone still shows one whole bar on a grid of triplets', async () => {
  const roll = await mount({ cells: stepCount(12) });
  const bar = box(roll.one('[data-bar]'));

  expect(roll.all('[data-line="count"]')[0]?.getAttribute('d')?.match(/M/g)).toHaveLength(12);
  expect(bar.left).toBeGreaterThanOrEqual(roll.sizes().keys.right - NEAR);
  expect(bar.right).toBeLessThanOrEqual(box(roll.scroller).right + NEAR);
});
