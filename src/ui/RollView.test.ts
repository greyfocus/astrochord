import { render } from 'vitest-browser-svelte';
import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { Part } from '$core/arrangement';
import { partSequence } from '$core/readout';
import { stepCount } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import { barTexts } from './roll-copy.js';
import RollView from './RollView.svelte';
import './Theme.svelte';
import { NOTES_HINT } from './views-copy.js';
import { studioOf } from './views-fixtures';

/** C, G, Am and F, one bar each, with the arpeggiator on and the bass off. */
function props(part: Part = 'arp') {
  const studio = studioOf([1, 5, 6, 4], { arp: { ...DEFAULT_PARTS.arp, on: true } });
  const conductor = new Conductor(new AudioLink(setup().connectAudio), studio);
  const reveal = new Reveal();

  reveal.openRoll(part, document.body);

  return {
    part,
    studio,
    cells: stepCount(16),
    conductor,
    reveal,
    status: 'Sound on.',
    quiet: true,
    ontoggle: vi.fn(),
  };
}

type Given = ReturnType<typeof props>;

afterEach(async () => {
  vi.restoreAllMocks();
  await page.viewport(414, 896);
});

const mount = (given: Given = props()) => render(RollView, given);

test.each([
  ['arp', 'Arp notes'],
  ['chords', 'Chord notes'],
] as const)(
  'is a modal dialog named for the %s part, with focus on its heading',
  async (p, name) => {
    const screen = await mount(props(p));
    const dialog = screen.getByRole('dialog', { name, exact: true });

    await expect.element(dialog).toBeVisible();
    expect(dialog.element().matches(':modal')).toBe(true);
    await expect.element(screen.getByRole('heading', { level: 2, name })).toHaveFocus();
  },
);

test('the bass part’s dialog is named too', async () => {
  const given = props('bass');

  given.studio.setBass({ on: true });

  const screen = await mount(given);

  await expect.element(screen.getByRole('dialog', { name: 'Bass notes' })).toBeVisible();
});

test('says which C the octave numbers count from', async () => {
  const screen = await mount();

  await expect.element(screen.getByText(NOTES_HINT)).toBeVisible();
});

const partButtons = (container: Element) => [
  ...container.querySelectorAll<HTMLButtonElement>('[role="group"] button'),
];

test('lists the parts, the shown one pressed and an off one disabled, each with its dot', async () => {
  const given = props();
  const screen = await mount(given);
  const buttons = partButtons(screen.container);

  await expect.element(screen.getByRole('group', { name: 'Parts' })).toBeVisible();
  expect(buttons.map((b) => b.textContent.trim())).toEqual([
    'Chords',
    'Arp',
    'Bass · off',
    'Drums · off',
  ]);
  expect(buttons.map((b) => b.disabled)).toEqual([false, false, true, true]);
  expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual([
    'false',
    'true',
    'false',
    'false',
  ]);

  for (const [i, button] of buttons.entries()) {
    const dot = button.querySelector('[aria-hidden="true"]') as HTMLElement;

    expect(dot.dataset['part']).toBe(['chords', 'arp', 'bass', 'drums'][i]);
    expect(dot.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(getComputedStyle(dot).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  }

  await screen.getByRole('button', { name: 'Chords', exact: true }).click();
  expect(given.reveal.roll).toBe('chords');
});

test.each([
  ['while a drum plays', [], false],
  [
    'not with every drum at None, which would open it empty',
    (['kick', 'snare', 'closed'] as const).map((drum) => ({ drum, hits: 0, rotate: 0 })),
    true,
  ],
])('the drums, on, can be chosen %s', async (_how, bent, disabled) => {
  const given = props();

  given.studio.setDrums({ on: true, bent });

  const screen = await mount(given);

  await expect.element(screen.getByRole('button', { name: 'Drums', exact: true })).toBeVisible();
  expect(partButtons(screen.container).at(-1)?.disabled).toBe(disabled);
});

test('✕ closes the roll', async () => {
  const given = props();
  const screen = await mount(given);

  await screen.getByRole('button', { name: 'Close notes' }).click();
  expect(given.reveal.roll).toBeNull();
});

test('a dialog the browser closes by itself closes the roll', async () => {
  const given = props();
  const screen = await mount(given);

  (screen.getByRole('dialog').element() as HTMLDialogElement).close();
  await expect.poll(() => given.reveal.roll).toBeNull();
});

test('has the text list of the part’s bars, and a named area that is not hidden', async () => {
  const given = props();
  const screen = await mount(given);
  const { studio } = given;
  const expected = barTexts(
    partSequence(studio.sequence, 'arp'),
    studio.chords,
    studio.settings.meter,
    stepCount(16),
  );
  const items = () =>
    [...screen.container.querySelectorAll('li')].map((li) => li.textContent.trim());

  expect(expected).toHaveLength(4);
  await expect.poll(items).toEqual([...expected]);

  const area = screen.getByRole('region', { name: 'Arp notes, drawn' }).element();

  expect(area.closest('[aria-hidden="true"]')).toBeNull();
  expect(area.getBoundingClientRect().height).toBeGreaterThan(100);
});

test('the play bar says where the loop is, and plays', async () => {
  const given = props();
  const screen = await mount(given);

  await expect.element(screen.getByText('4 bars')).toBeVisible();
  await screen.getByRole('button', { name: 'Play' }).click();
  expect(given.ontoggle).toHaveBeenCalledTimes(1);

  given.conductor.playing = true;
  given.conductor.currentBar = 1;
  await expect.element(screen.getByText('Bar 2 of 4 · G')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
});

test('a status that asks for something shows', async () => {
  const given = props();
  const screen = await mount(given);
  const status = screen.getByRole('status');

  await expect.element(status).toHaveClass('visually-hidden');
  await screen.rerender({ ...given, status: 'Sound is paused.', quiet: false });
  await expect.element(screen.getByText('Sound is paused.')).toBeVisible();
  await expect.element(status).not.toHaveClass('visually-hidden');
});

/** Holds the frames back; what it returns runs those asked for so far. */
function holdFrames(): () => void {
  const frames: FrameRequestCallback[] = [];

  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));

  return () => {
    frames.splice(0).forEach((frame) => {
      frame(performance.now());
    });
  };
}

// Drawn all at once, a long fast loop holds up the player for longer than it hands over ahead.
test('opens before its notes are drawn or listed, which come in later tasks', async () => {
  const nextFrame = holdFrames();
  const screen = await mount();
  const drawn = () => screen.container.querySelector('.roll-scroll');
  const listed = () => screen.container.querySelectorAll('li');

  await expect.element(screen.getByRole('heading', { level: 2, name: 'Arp notes' })).toHaveFocus();
  expect(drawn()).toBeNull();
  expect(listed()).toHaveLength(0);

  nextFrame();
  await expect.poll(drawn).not.toBeNull();
  expect(listed()).toHaveLength(0);

  await expect
    .poll(() => {
      nextFrame();

      return listed().length;
    })
    .toBeGreaterThan(0);
});

test('lists another part’s notes in a later task than it draws them', async () => {
  const given = props();
  const screen = await mount(given);
  const items = () =>
    [...screen.container.querySelectorAll('li')].map((li) => li.textContent.trim());

  await expect.poll(items).toHaveLength(4);

  const arp = items();
  const nextFrame = holdFrames();

  await screen.rerender({ ...given, part: 'chords' });
  await expect.element(screen.getByRole('region', { name: 'Chord notes, drawn' })).toBeVisible();
  expect(items()).toEqual([]);

  await expect
    .poll(() => {
      nextFrame();

      return items();
    })
    .toHaveLength(4);
  expect(items()).not.toEqual(arp);
});

test('a quick switch to another part and back lists the notes in a later task too', async () => {
  const given = props();
  const screen = await mount(given);
  const listed = () => screen.container.querySelectorAll('li');

  await expect.poll(() => listed().length).toBe(4);

  const nextFrame = holdFrames();

  await screen.rerender({ ...given, part: 'chords' });
  await screen.rerender({ ...given, part: 'arp' });
  await expect.element(screen.getByRole('region', { name: 'Arp notes, drawn' })).toBeVisible();
  expect(listed()).toHaveLength(0);

  await expect
    .poll(() => {
      nextFrame();

      return listed().length;
    })
    .toBe(4);
});

/** The boxes of the four part buttons, all four parts on, in a window this wide. */
async function partBoxes(width: number): Promise<DOMRect[]> {
  await page.viewport(width, 800);

  const given = props();

  given.studio.setBass({ on: true });
  given.studio.setDrums({ on: true });

  const { container } = await mount(given);

  return partButtons(container).map((button) => button.getBoundingClientRect());
}

/** The least a touch target measures each way, in pixels. */
const TOUCH_TARGET = 44;

test.each([360, 390])('at %i px the four parts stand on one line beside ✕', async (width) => {
  const boxes = await partBoxes(width);

  expect(boxes).toHaveLength(4);
  expect(new Set(boxes.map((box) => box.top)).size).toBe(1);

  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(box.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
});

test('at 320 px the parts wrap onto a second line', async () => {
  const boxes = await partBoxes(320);

  expect(new Set(boxes.map((box) => box.top)).size).toBe(2);
});
