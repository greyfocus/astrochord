import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { Part } from '$core/arrangement';
import { position } from '$core/time';
import type { Position } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import Lane from './Lane.svelte';
import './Theme.svelte';
import { studioOf } from './views-fixtures';
import { lane } from './app-fixtures';

const studio = studioOf([1, 5], { arp: { ...DEFAULT_PARTS.arp, on: true } });
const empty = studioOf([]);

function props(part: Part, from = studio) {
  return {
    part,
    bars: from.chords.length,
    sequence: from.sequence,
    meter: from.settings.meter,
    position: null as Position | null,
    on: true,
    notice: null as string | null,
    expanded: false,
    hidden: false,
    onopen: vi.fn(),
    ontoggle: vi.fn(),
    onexpand: vi.fn(),
  };
}

/** A lane in a grid, as the stage holds it: it takes its width from its columns. */
async function mount(given: ReturnType<typeof props>) {
  const screen = await render(Lane, given);

  screen.container.style.display = 'grid';

  return screen;
}

const rects = (container: Element) => [...container.querySelectorAll('rect')];

test.each(['chords', 'arp'] as const)(
  'the %s lane draws that part’s events alone',
  async (part) => {
    const screen = await mount(props(part));
    const events = studio.sequence.events.filter((e) => e.part === part);

    expect(events.length).toBeGreaterThan(0);
    expect(rects(screen.container).map((r) => r.getAttribute('data-part'))).toEqual(
      events.map(() => part),
    );
  },
);

test('is a button named for its part, with a decorative roll, that opens from itself', async () => {
  const given = props('chords');
  const screen = await mount(given);
  const button = screen.getByRole('button', { name: 'Chords', exact: true });

  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  await button.click();
  expect(given.onopen).toHaveBeenCalledWith(button.element());
  await screen.rerender({ ...given, expanded: true });
  await expect.element(button).toHaveAttribute('aria-expanded', 'true');
});

test('an off part keeps an empty lane that says how to add it', async () => {
  const off = studioOf([1, 5]);
  const screen = await mount({ ...props('arp', off), on: false });

  expect(rects(screen.container)).toHaveLength(0);
  await expect
    .element(screen.getByRole('button', { name: 'Arp Off · tap to add an arpeggio' }))
    .toBeVisible();
});

test('with no chords it says where they will be heard', async () => {
  const screen = await mount(props('chords', empty));

  await expect.element(screen.getByText('Add chords to hear them here.')).toBeVisible();
});

test('shows the notice of a replaced sound', async () => {
  const notice = 'Electric piano is playing instead.';
  const screen = await mount({ ...props('chords'), notice });

  await expect.element(screen.getByText(notice)).toBeVisible();
});

test.each([true, false])('the playhead crosses the lane, with its part on: %s', async (on) => {
  const from = on ? studio : studioOf([1, 5]);
  const screen = await mount({ ...props('arp', from), on, position: position(8) });
  const svg = screen.container.querySelector('svg') as SVGElement;
  const line = screen.container.querySelector('.playhead') as SVGElement;
  const box = svg.getBoundingClientRect();

  expect((line.getBoundingClientRect().left - box.left) / box.width).toBeCloseTo(0.25, 1);
});

test('a hidden lane is not shown', async () => {
  const screen = await mount({ ...props('arp'), hidden: true });

  await expect.element(lane(screen, 'arp')).not.toBeVisible();
  await expect.element(screen.getByRole('switch', { includeHidden: true })).not.toBeVisible();
});

test('the off chord lane says how to add the chords', async () => {
  const screen = await mount({ ...props('chords'), on: false });

  await expect
    .element(screen.getByRole('button', { name: 'Chords Off · tap to add the chords' }))
    .toBeVisible();
});

const dotOf = (container: Element) => container.querySelector('[role="switch"]') as HTMLElement;

test('the dot is a switch of its own', async () => {
  const given = props('arp');
  const screen = await mount(given);
  const dot = screen.getByRole('switch', { name: 'Arp lane', exact: true });
  const button = lane(screen, 'arp').element();

  await expect.element(dot).toHaveAttribute('aria-checked', 'true');
  await dot.click();
  expect(given.ontoggle).toHaveBeenCalledTimes(1);
  expect(given.onopen).not.toHaveBeenCalled();
  expect(button.contains(dot.element())).toBe(false);
  (dot.element() as HTMLElement).focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(button);
  await screen.rerender({ ...given, on: false });
  await expect.element(dot).toHaveAttribute('aria-checked', 'false');
});

/** What is hit at a point of a box, as fractions of its width and height. */
function hit(box: DOMRect, x: number, y: number): Element | null {
  return document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
}

test('a tap anywhere else opens the lane', async () => {
  const screen = await mount(props('arp'));
  const button = lane(screen, 'arp').element();
  const name = screen.getByText('Arp', { exact: false }).element().getBoundingClientRect();
  const roll = (screen.container.querySelector('svg') as SVGElement).getBoundingClientRect();

  for (const found of [hit(name, 0.1, 0.5), hit(roll, 0.5, 0.5), hit(roll, 0.99, 0.5)])
    expect(found?.closest('button')).toBe(button);
});

test.each(['4rem', '2.5rem'])(
  'the dot is at least 44 by 44 pixels, inside its lane, and clear of the name: %s',
  async (height) => {
    const screen = await mount(props('chords'));

    screen.container.style.setProperty('--lane-height', height);

    const dot = dotOf(screen.container).getBoundingClientRect();
    const around = (screen.container.querySelector('.lane') as Element).getBoundingClientRect();
    const range = document.createRange();

    range.selectNodeContents(screen.getByText('Chords', { exact: false }).element());

    expect(dot.width).toBeGreaterThanOrEqual(44);
    expect(dot.height).toBeGreaterThanOrEqual(44);
    expect(dot.left).toBeGreaterThanOrEqual(around.left);
    expect(dot.top).toBeGreaterThanOrEqual(around.top);
    expect(dot.right).toBeLessThanOrEqual(around.right);
    expect(dot.bottom).toBeLessThanOrEqual(around.bottom);
    expect(range.getBoundingClientRect().left).toBeGreaterThanOrEqual(dot.right);

    const mark = (dotOf(screen.container).firstElementChild as Element).getBoundingClientRect();
    const name = range.getBoundingClientRect();

    expect(Math.abs(mark.top + mark.height / 2 - (name.top + name.height / 2))).toBeLessThan(2);

    for (const x of [0.05, 0.5, 0.95])
      for (const y of [0.05, 0.5, 0.95])
        expect(hit(dot, x, y)?.closest('button')).toBe(dotOf(screen.container));
  },
);

test.each(['chords', 'arp'] as const)(
  'the %s dot is filled when on and an outline when off',
  async (part) => {
    const given = props(part);
    const screen = await mount(given);
    const mark = () => getComputedStyle(dotOf(screen.container).firstElementChild as Element);
    const clear = 'rgba(0, 0, 0, 0)';

    expect(mark().backgroundColor).not.toBe(clear);
    await screen.rerender({ ...given, on: false });
    expect(mark().backgroundColor).toBe(clear);
    expect(Number.parseFloat(mark().borderTopWidth)).toBeGreaterThan(0);
    expect(mark().borderTopColor).not.toBe(clear);
  },
);

const expander = (container: Element) =>
  container.querySelector<HTMLElement>('[data-focus-key="roll-arp"]');

test('a lane that is on has a ⤢ that opens its notes, not the sheet', async () => {
  const given = props('arp');
  const screen = await mount(given);
  const button = screen.getByRole('button', { name: 'Larger arp notes' });

  await button.click();
  expect(given.onexpand).toHaveBeenCalledWith(button.element());
  expect(button.element()).toBe(expander(screen.container));
  expect(given.onopen).not.toHaveBeenCalled();
  expect(lane(screen, 'arp').element().contains(button.element())).toBe(false);
});

test('a lane that is off, or has no chords, has no ⤢', async () => {
  const off = await mount({ ...props('arp'), on: false });

  expect(expander(off.container)).toBeNull();
  await off.unmount();

  const none = await mount(props('arp', empty));

  expect(expander(none.container)).toBeNull();
});

test.each(['4rem', '2.5rem'])(
  '⤢ is at least 44 by 44 pixels in its lane’s top right corner: %s',
  async (height) => {
    const screen = await mount(props('arp'));

    screen.container.style.setProperty('--lane-height', height);

    const button = expander(screen.container) as HTMLElement;
    const own = button.getBoundingClientRect();
    const around = (screen.container.querySelector('.lane') as Element).getBoundingClientRect();

    expect(own.width).toBeGreaterThanOrEqual(44);
    expect(own.height).toBeGreaterThanOrEqual(44);
    expect(own.top).toBeCloseTo(around.top, 0);
    expect(own.right).toBeCloseTo(around.right, 0);
    expect(own.bottom).toBeLessThanOrEqual(around.bottom);

    for (const x of [0.05, 0.5, 0.95])
      for (const y of [0.05, 0.5, 0.95]) expect(hit(own, x, y)?.closest('button')).toBe(button);
  },
);

test('a long notice does not reach under ⤢', async () => {
  const notice = 'A very long sound name is playing instead, since yours is gone. '.repeat(4);
  const screen = await mount({ ...props('arp'), notice });

  screen.container.style.width = '320px';

  const own = (expander(screen.container) as HTMLElement).getBoundingClientRect();
  const range = document.createRange();

  range.selectNodeContents(screen.getByText(notice.trim()).element());

  for (const line of range.getClientRects()) expect(line.right).toBeLessThanOrEqual(own.left);
});

const right = (rect: Element) =>
  Number(rect.getAttribute('x')) + Number(rect.getAttribute('width'));

test('strummed notes stand at their exact starts and end together', async () => {
  const strummed = studioOf([1], {
    chords: { ...DEFAULT_PARTS.chords, voicing: 'close', strum: 'slow' },
  });
  const screen = await mount(props('chords', strummed));

  // The space after a note is the same for all three, so their ends stay together.
  await expect
    .poll(() => new Set(rects(screen.container).map((r) => right(r).toFixed(3))).size)
    .toBe(1);
  expect(rects(screen.container).map((r) => Number(r.getAttribute('x')))).toEqual([0, 0.5, 1]);
});
