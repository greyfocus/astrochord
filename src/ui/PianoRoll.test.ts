import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { duration, position } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import PianoRoll from './PianoRoll.svelte';
import { studioOf } from './views-fixtures';

function props(studio: ReturnType<typeof studioOf>, at: number | null = null) {
  return {
    sequence: studio.sequence,
    meter: studio.settings.meter,
    position: at === null ? null : position(at),
  };
}

const withArp = { arp: { ...DEFAULT_PARTS.arp, on: true } };

test('draws one rectangle per event, the arpeggio ones narrower', async () => {
  const studio = studioOf([1, 5], withArp);
  const screen = await render(PianoRoll, props(studio));
  const rects = [...screen.container.querySelectorAll('rect[data-part]')];
  const width = (part: string) =>
    Number(rects.find((r) => r.getAttribute('data-part') === part)?.getAttribute('width'));

  expect(rects).toHaveLength(studio.sequence.events.length);
  expect(width('arp')).toBeLessThan(width('chords'));
});

test('moves the marks it has when the bars shift', async () => {
  const [before, after] = [studioOf([1, 4, 5]), studioOf([4, 5])];
  const screen = await render(PianoRoll, props(before));
  const marks = () => [...screen.container.querySelectorAll('rect[data-part]')];
  const kept = marks().slice(0, after.sequence.events.length);

  await screen.rerender(props(after));

  expect(kept.length).toBeGreaterThan(0);
  expect(marks().every((mark, i) => mark === kept[i])).toBe(true);
  expect(marks().map((mark) => [mark.getAttribute('x'), mark.getAttribute('data-pitch')])).toEqual(
    after.sequence.events.map((event) => [String(event.start), String(event.pitch)]),
  );
});

test('is decoration, and stretches its notes over the whole loop', async () => {
  const studio = studioOf([1, 4, 5]);
  const screen = await render(PianoRoll, props(studio));
  const svg = screen.container.querySelector('svg');

  expect(svg?.getAttribute('aria-hidden')).toBe('true');
  expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 48 \d+$/);
});

test('draws the playhead a quarter across at position 8 of 32', async () => {
  const studio = studioOf([1, 5]);
  const stopped = await render(PianoRoll, props(studio));

  expect(stopped.container.querySelector('.playhead')).toBeNull();

  const screen = await render(PianoRoll, props(studio, 8));
  const svg = screen.container.querySelector('svg') as SVGElement;
  const line = screen.container.querySelector('.playhead') as SVGElement;
  const across =
    (line.getBoundingClientRect().left - svg.getBoundingClientRect().left) /
    svg.getBoundingClientRect().width;

  expect(across).toBeCloseTo(0.25, 1);
});

test('draws nothing for an empty loop', async () => {
  const studio = studioOf([]);
  const screen = await render(PianoRoll, props(studio));

  expect(screen.container.querySelectorAll('rect')).toHaveLength(0);
});

const rectsOf = (container: Element) => [...container.querySelectorAll('rect[data-part]')];

/** A part drawn as the lane draws it, at a lane's width. */
async function drawn(studio: ReturnType<typeof studioOf>) {
  const screen = await render(PianoRoll, props(studio));

  screen.container.style.width = '300px';
  screen.container.style.setProperty('--lane-height', '64px');

  return screen;
}

test('parts notes that follow on at one pitch with a gap, never an edge', async () => {
  const studio = studioOf([1, 4, 5], {
    chords: { ...DEFAULT_PARTS.chords, pattern: 'ballad' },
  });
  const screen = await drawn(studio);
  const first = String(studio.sequence.events[0]?.pitch);
  const row = rectsOf(screen.container).filter((r) => r.getAttribute('data-pitch') === first);

  expect(row.length).toBeGreaterThan(1);

  for (const rect of rectsOf(screen.container)) expect(getComputedStyle(rect).stroke).toBe('none');

  await expect
    .poll(() => {
      const [a, b] = row.map((r) => r.getBoundingClientRect());

      return (b?.left ?? 0) - (a?.right ?? 0);
    })
    .toBeGreaterThan(0.5);
});

test.each([
  ['three octaves', { arp: { ...DEFAULT_PARTS.arp, on: true, octaves: 3 as const } }],
  ['spread', { chords: { ...DEFAULT_PARTS.chords, voicing: 'spread' as const } }],
])('with %s every note stays at least 3 pixels high, on its pitch', async (_name, parts) => {
  const studio = studioOf([1, 4, 5, 6], parts);
  const screen = await drawn(studio);

  /** How much of each note is inside the drawing, whose edge clips the rest. */
  const heights = () => {
    const edge = (screen.container.querySelector('svg') as SVGElement).getBoundingClientRect();

    return rectsOf(screen.container).map((r) => {
      const box = r.getBoundingClientRect();

      return Math.min(box.bottom, edge.bottom) - Math.max(box.top, edge.top);
    });
  };

  await expect.poll(() => Math.min(...heights())).toBeGreaterThanOrEqual(2.9);

  const [a, b] = rectsOf(screen.container);

  const middle = (rect: Element | undefined) => {
    const box = rect?.getBoundingClientRect();

    return (box?.top ?? 0) + (box?.height ?? 0) / 2;
  };

  const pitch = (rect: Element | undefined) => Number(rect?.getAttribute('data-pitch'));

  expect(Math.sign(middle(a) - middle(b))).toBe(Math.sign(pitch(b) - pitch(a)));
});

test('a loop of one pitch has twelve rows, its notes in the middle', async () => {
  const whole = studioOf([1]).sequence;
  const sequence = { ...whole, events: whole.events.slice(0, 1) };
  const screen = await render(PianoRoll, { ...props(studioOf([1])), sequence });
  const [, , , rows] =
    screen.container.querySelector('svg')?.getAttribute('viewBox')?.split(' ') ?? [];
  const rect = rectsOf(screen.container)[0];
  const middle = Number(rect?.getAttribute('y')) + Number(rect?.getAttribute('height')) / 2;

  expect(rows).toBe('12');
  expect(middle).toBe(6);
});

test('a loop with no notes has no bar lines', async () => {
  const studio = studioOf([1, 5]);
  const sequence = { ...studio.sequence, events: [] };
  const screen = await render(PianoRoll, { ...props(studio), sequence });

  expect(screen.container.querySelectorAll('.bar-line')).toHaveLength(0);
});

test('the shortest note is still a pixel wide', async () => {
  const whole = studioOf([1]).sequence;
  const events = whole.events.slice(0, 1).map((event) => ({ ...event, length: duration(1 / 8) }));
  const screen = await render(PianoRoll, {
    ...props(studioOf([1])),
    sequence: { ...whole, events },
  });

  screen.container.style.width = '64px';

  await expect
    .poll(() => rectsOf(screen.container)[0]?.getBoundingClientRect().width)
    .toBeGreaterThanOrEqual(0.99);
});
