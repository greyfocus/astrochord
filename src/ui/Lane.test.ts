import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import type { Part } from '$core/arrangement';
import { position } from '$core/time';
import type { Position } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import Lane from './Lane.svelte';
import { studioOf } from './views-fixtures';
import { lane } from './app-fixtures';

const studio = studioOf([1, 5], { arp: { ...DEFAULT_PARTS.arp, on: true } });
const empty = studioOf([]);

function props(part: Part, from = studio) {
  return {
    part,
    sequence: from.sequence,
    meter: from.settings.meter,
    position: null as Position | null,
    on: true,
    notice: null as string | null,
    expanded: false,
    hidden: false,
    onopen: vi.fn(),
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
});

test('the off chord lane says how to add the chords', async () => {
  const screen = await mount({ ...props('chords'), on: false });

  await expect
    .element(screen.getByRole('button', { name: 'Chords Off · tap to add the chords' }))
    .toBeVisible();
});
