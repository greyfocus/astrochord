import { tick } from 'svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import {
  closeDetail,
  LOOP,
  lane,
  memoryStore,
  mountLoop,
  progression,
  renderApp,
  setup,
} from './app-fixtures';
import { chip, openKey, openLane, openSound, tapChord, widenLetters } from './app-fixtures';
import type { Screen } from './app-fixtures';

const UNDO = 'Undo: bring back what was replaced or cleared';
const WIDE = [1280, 800] as const;
const TOUCH_TARGET = 44;
/** More than the ideas it takes to draw both chord kinds and loops of two lengths. */
const MOST_IDEAS = 20;
const FEWEST_IDEAS = 6;

const stage = (screen: Screen) => screen.getByRole('region', { name: 'Your progression' });
const line = (screen: Screen) => screen.getByText(/^New idea: .+\.$/).first();
const heading = (screen: Screen) => screen.getByRole('heading', { name: 'Your progression' });
const keyButton = (screen: Screen) =>
  screen.getByRole('button', { name: /▾$/ }).element().textContent.trim();
const tiles = (screen: Screen) =>
  progression(screen)
    .elements()
    .map((item) => item.textContent.trim());
const chordButtons = (screen: Screen) =>
  screen.container.querySelector('#chord-buttons .tools') as HTMLElement;
const newIdea = (screen: Screen) => chip(screen, 'New idea').last().click();

async function empty(width = 414, height = 896) {
  await page.viewport(width, height);

  return renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
}

/** What the words of a button take on one line, with its padding and border. */
function neededWidth(button: HTMLElement): number {
  const copy = button.cloneNode(true) as HTMLElement;

  copy.style.cssText = 'position: absolute; width: max-content; white-space: nowrap';
  button.parentElement?.append(copy);

  const { width } = copy.getBoundingClientRect();

  copy.remove();

  return width;
}

test.each([
  [320, 640, ['New idea', 'Presets', 'Roll chords', 'Clear all', 'Undo']],
  [414, 896, ['New idea', 'Presets', 'Roll chords', 'Clear all', 'Undo']],
  [1280, 800, ['New idea', 'Presets', 'Roll chords', 'Clear all']],
])('at %i wide the buttons stand in order, each as wide as its words', async (w, h, names) => {
  const screen = await empty(w, h);
  const buttons = [...chordButtons(screen).querySelectorAll('button')];

  expect(buttons.map((each) => each.textContent.trim())).toEqual(names);

  for (const button of buttons) {
    const box = button.getBoundingClientRect();

    expect(box.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(box.width).toBeGreaterThanOrEqual(neededWidth(button) - 0.5);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(w);
    expect(getComputedStyle(button).whiteSpace).toBe('nowrap');
  }
});

/** Waits for what is drawn a frame after a tap: the chord buttons of the new key and kind. */
async function nextFrame(): Promise<void> {
  // The update that puts the drawing off comes first, so that its frame is asked for before this one.
  await tick();
  await new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done));
  });
}

test.each([
  [320, 640],
  [390, 844],
  [1024, 768],
  [1280, 800],
])('at %i wide New idea stays where it is, in wide letters too', async (width, height) => {
  widenLetters();

  const screen = await empty(width, height);
  const button = () => chordButtons(screen).querySelector('button') as HTMLElement;
  const kinds = new Set<string>();
  const lengths = new Set<number>();
  const tops: number[] = [];

  await stage(screen).getByRole('button', { name: 'New idea' }).click();

  // The seed is fixed, so the same ideas come every time.
  while (tops.length < FEWEST_IDEAS || kinds.size < 2 || lengths.size < 2) {
    expect(tops.length).toBeLessThan(MOST_IDEAS);
    // Not the locator's click, which first scrolls the button into view and hides that it moved.
    button().click();
    await nextFrame();
    tops.push(button().getBoundingClientRect().top);
    kinds.add(
      chordButtons(screen)
        .closest('section')
        ?.querySelector('.kinds [aria-pressed="true"]')
        ?.textContent.trim() ?? '',
    );
    lengths.add(tiles(screen).length);
  }

  for (const top of tops) expect(top).toBeCloseTo(tops[0] ?? NaN, 0);
});

/** How far one button's top is under another's bottom. */
const under = (lower?: DOMRect, upper?: DOMRect) => (lower?.top ?? NaN) - (upper?.bottom ?? NaN);

test('wide: New idea and Clear all take the whole width, over and under the other two', async () => {
  const screen = await empty(...WIDE);
  const [idea, presets, roll, clear] = [...chordButtons(screen).querySelectorAll('button')].map(
    (each) => each.getBoundingClientRect(),
  );

  expect(idea?.width).toBeCloseTo(chordButtons(screen).getBoundingClientRect().width, 0);
  expect(under(presets, idea)).toBeGreaterThanOrEqual(0);
  expect(roll?.top).toBe(presets?.top);
  expect(under(clear, roll)).toBeGreaterThanOrEqual(0);
  expect(clear?.width).toBeCloseTo(idea?.width ?? NaN, 0);
});

test('New idea in the empty progression gives chords and focuses the heading', async () => {
  const screen = await empty();

  await stage(screen).getByRole('button', { name: 'New idea' }).click();
  await expect.element(screen.getByText('Start here')).not.toBeInTheDocument();
  expect(progression(screen).elements().length).toBeGreaterThan(0);
  await expect.element(heading(screen)).toHaveFocus();
});

test('removing the last chord focuses New idea', async () => {
  const screen = await empty();

  await tapChord(screen, 'C · I');
  await chip(screen, 'C · I, chord 1').click();
  await chip(screen, 'Remove C · I, chord 1').click();
  await expect.element(stage(screen).getByRole('button', { name: 'New idea' })).toHaveFocus();
});

test('the stage names the idea, with an Undo that brings the loop back', async () => {
  const { screen } = await mountLoop();
  const key = keyButton(screen);

  await newIdea(screen);
  await expect.element(line(screen)).toBeVisible();
  expect(tiles(screen)).not.toEqual(LOOP);
  await stage(screen).getByRole('button', { name: 'Undo' }).click();
  expect(tiles(screen)).toEqual(LOOP);
  expect(keyButton(screen)).toBe(key);
  await expect.element(heading(screen)).toHaveFocus();
});

test('a level leaves the line and its Undo', async () => {
  const { screen } = await mountLoop();

  await newIdea(screen);
  await openSound(screen, 'chords');
  await screen.getByRole('slider', { name: 'Level' }).fill('5');
  await closeDetail(screen);
  await expect.element(line(screen)).toBeVisible();
  await expect.element(chip(screen, UNDO)).toBeEnabled();
});

test('a level leaves the line of a loaded preset too', async () => {
  const { screen } = await mountLoop();

  await chip(screen, 'Presets').click();
  await screen.getByRole('button', { name: /^Axis/ }).click();
  await closeDetail(screen);
  await openSound(screen, 'chords');
  await screen.getByRole('slider', { name: 'Level' }).fill('5');
  await closeDetail(screen);
  await expect.element(screen.getByText('Loaded "Axis".')).toBeVisible();
});

test('a tempo change takes the line and the Undo away', async () => {
  const { screen } = await mountLoop();

  await newIdea(screen);
  await openKey(screen);
  await chip(screen, 'Faster').click();
  await closeDetail(screen);
  await expect.element(line(screen)).not.toBeInTheDocument();
  await expect.element(chip(screen, UNDO)).toBeDisabled();
});

/** The text of the lanes, which shows what each part plays. */
const lanes = (screen: Screen) =>
  (['chords', 'arp', 'bass'] as const).map(
    (part) => lane(screen, part).element().parentElement?.innerHTML,
  );

test('a new idea changes the key button and the lanes, and Undo the tempo and switches', async () => {
  const { screen } = await mountLoop();
  const switches = () =>
    screen
      .getByRole('switch')
      .elements()
      .map((each) => each.getAttribute('aria-checked'));
  const before = { key: keyButton(screen), lanes: lanes(screen), switches: switches() };

  await newIdea(screen);
  expect(keyButton(screen)).not.toBe(before.key);
  expect(lanes(screen)).not.toEqual(before.lanes);
  // Every recipe has a bass, which is off before.
  expect(switches()).not.toEqual(before.switches);
  await chip(screen, UNDO).click();
  expect(keyButton(screen)).toBe(before.key);
  expect(switches()).toEqual(before.switches);
});

test('About these chords explains New idea, Roll chords, then Clear all', async () => {
  const screen = await empty();

  await chip(screen, 'About these chords').click();

  const idea = screen.getByText('New idea: chords with a tempo, rhythms and sounds to match.');
  const roll = screen.getByText(
    'Roll chords: four chords that lead into each other and back home, at random. ' +
      'The rest stays as it is.',
  );

  const clear = screen.getByText(
    'Clear all: an empty loop with only the chords on, as on your first visit. ' +
      'Your saved loops stay.',
  );

  await expect.element(idea).toBeVisible();
  await expect.element(roll).toBeVisible();
  await expect.element(clear).toBeVisible();
  expect(roll.element().compareDocumentPosition(clear.element())).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(idea.element().compareDocumentPosition(roll.element())).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
});

test('wide: the bass’s open notes stay and show the new values', async () => {
  await page.viewport(...WIDE);

  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const bass = screen.getByRole('switch', { name: 'Bass line', exact: true });

  await openLane(screen, 'bass');
  await expect.element(bass).toHaveAttribute('aria-checked', 'false');
  await newIdea(screen);
  await expect.element(bass).toHaveAttribute('aria-checked', 'true');
  await expect.element(screen.getByRole('heading', { name: 'Bass notes' })).toBeVisible();
});
