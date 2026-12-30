// The drums' notes panel, on the whole page.
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import { render } from 'vitest-browser-svelte';

import { seededRandom } from '$core/random';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { SAVE_VERSION } from '$state/saved';

import {
  chooseIn,
  closeDetail,
  lane,
  memoryStore,
  openKey,
  openLane,
  openSound,
  renderApp,
  setup,
} from './app-fixtures';
import type { Screen } from './app-fixtures';
import App from './App.svelte';
import { counting } from './keeper-fixtures';
import { button, openMenu } from './loops-page-fixtures';
import { expectInOrder } from './order-fixtures';

afterEach(async () => {
  await page.viewport(414, 896);
});

const DRUMS = { ...DEFAULT_PARTS.drums, on: true };
const CHORDS_OFF = { ...DEFAULT_PARTS.chords, on: false };
/** Boom bap in 4/4 as the grid shows it: the spec's rows, the open hat's end first. */
const BOOM_BAP = [
  ['closed', 'n.n.n.n.n.n.n.n.'],
  ['snare', '....l....s..l...'],
  ['kick', 'l......n..n.....'],
];
/** Every drum of the rock beat silenced. */
const NONE_LEFT = (['kick', 'snare', 'closed'] as const).map((drum) => ({
  drum,
  hits: 0,
  rotate: 0,
}));

function store(parts: Partial<Parts> = {}, meter = '4/4') {
  return memoryStore({
    version: SAVE_VERSION,
    meter,
    progression: [1, 5].map((degree) => ({ degree, borrowed: false, seventh: false })),
    parts: { ...DEFAULT_PARTS, drums: DRUMS, ...parts },
    keyboardOpen: true,
  });
}

async function open(parts: Partial<Parts> = {}, meter = '4/4') {
  const screen = await renderApp({
    connectAudio: setup().connectAudio,
    store: store(parts, meter),
  });

  await openLane(screen, 'drums');

  return screen;
}

const beatMenu = (screen: Screen) => screen.getByRole('combobox', { name: 'Beat' });
const more = (screen: Screen) => screen.getByRole('button', { name: /^More/ });
const moreText = (screen: Screen) => more(screen).element().textContent;
const hits = (screen: Screen, drum: string) =>
  screen.getByRole('group', { name: drum, exact: true }).getByRole('combobox', { name: 'Hits' });

/** The grid as struck: each drum's row, a letter to a cell. */
const grid = (screen: Screen) =>
  Array.from(screen.container.querySelectorAll('[data-drum]'), (row) => [
    row.getAttribute('data-drum'),
    Array.from(row.querySelectorAll('.cell'), (cell) =>
      (cell.getAttribute('data-strength') ?? '.').charAt(0),
    ).join(''),
  ]);

test('the panel holds its parts in order', async () => {
  const screen = await open();

  expectInOrder(
    ...[
      screen.getByRole('switch', { name: 'Drums', exact: true }),
      screen.getByText('Play a beat. Kick, snare and hats under the loop.'),
      beatMenu(screen),
      screen.getByText(/^Rock beat: a steady kick/),
      screen.getByRole('heading', { name: 'Steps in one bar' }),
      screen.getByRole('figure', { name: 'Drums' }),
      screen.getByRole('button', { name: 'Roll a new beat' }),
      more(screen),
    ].map((found) => found.element()),
  );
});

test('choosing a beat sets the bent drums back, and the grid follows', async () => {
  const bent = [{ drum: 'kick', hits: 5, rotate: 0 }] as const;
  const screen = await open({ drums: { ...DRUMS, bent } });

  await expect.poll(() => moreText(screen)).toMatch(/Kick 5 of 16$/);
  await beatMenu(screen).selectOptions('Boom bap');
  await expect.poll(() => moreText(screen)).not.toMatch(/Kick/);
  await expect.poll(() => grid(screen)).toEqual(BOOM_BAP);
  await expect.element(screen.getByText(/^Boom bap: a heavy kick/)).toBeVisible();
});

test('choosing the beat already chosen keeps the bends', async () => {
  const bent = [{ drum: 'kick', hits: 5, rotate: 0 }] as const;
  const screen = await open({ drums: { ...DRUMS, bent } });
  const before = grid(screen);

  await beatMenu(screen).selectOptions('Rock beat');
  await expect.poll(() => moreText(screen)).toMatch(/Kick 5 of 16$/);
  expect(grid(screen)).toEqual(before);
});

test('Invent another changes the grid', async () => {
  const screen = await open({ drums: { ...DRUMS, beat: 'invent' } });
  const before = grid(screen);

  await screen.getByRole('button', { name: 'Invent another' }).click();
  await expect.poll(() => grid(screen)).not.toEqual(before);
});

test('Roll a new beat takes another beat', async () => {
  const screen = await open();

  await screen.getByRole('button', { name: 'Roll a new beat' }).click();
  await expect.element(beatMenu(screen)).not.toHaveDisplayValue('Rock beat');
});

test('a bent drum shows in the grid, and focus stays as Rotate comes and goes', async () => {
  const screen = await open();

  await more(screen).click();

  const kick = hits(screen, 'Kick');

  kick.element().focus();
  await kick.selectOptions('5 of 16');
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).toBeInTheDocument();
  await expect.element(kick).toHaveFocus();
  expect(grid(screen).at(-1)).toEqual(['kick', 'l...l..n..n..n..']);
  await kick.selectOptions('16 of 16');
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).not.toBeInTheDocument();
  await expect.element(kick).toHaveFocus();
});

/** Changes the time signature from the panel, and comes back to the drums' More row. */
async function changeMeter(screen: Screen, meter: string): Promise<void> {
  await closeDetail(screen);
  await openKey(screen);
  await chooseIn(screen, 'Time signature', meter);
  await closeDetail(screen);
  await openLane(screen, 'drums');
}

test('a change of meter fits the values shown, and the way back gives them again', async () => {
  const bent = [{ drum: 'kick', hits: 16, rotate: 0 }] as const;
  const screen = await open({ drums: { ...DRUMS, bent } });

  await more(screen).click();
  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue('16 of 16');
  await changeMeter(screen, '3/4');
  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue('12 of 12');
  await changeMeter(screen, '4/4');
  await expect.element(hits(screen, 'Kick')).toHaveDisplayValue('16 of 16');
});

test('the drums’ sound has Level and the three kits, no Shape, and the bass no kit', async () => {
  const screen = await render(App, {
    catalogue: SYNTH_CATALOGUE,
    random: seededRandom(1),
    keeper: counting(),
    connectAudio: setup().connectAudio,
    store: store({ bass: { ...DEFAULT_PARTS.bass, on: true } }),
  });
  const kits = ['Room kit', 'Machine kit', 'Dusty kit'];
  const choice = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

  await openSound(screen, 'drums');
  await expect.element(screen.getByRole('slider', { name: 'Level' })).toBeInTheDocument();
  await expect.element(screen.getByText('Shape', { exact: true })).not.toBeInTheDocument();
  await screen.getByRole('button', { name: /^Sound/ }).click();

  for (const name of kits) await expect.element(choice(name).first()).toBeVisible();

  await screen.getByRole('button', { name: /^Close/ }).click();
  await openSound(screen, 'bass');
  await screen.getByRole('button', { name: /^Sound/ }).click();
  await expect.element(screen.getByRole('slider', { name: 'Level' })).toBeInTheDocument();

  for (const name of kits) await expect.element(choice(name)).not.toBeInTheDocument();
});

test('alone, the drums outline no key and leave no notes to copy, and Export works', async () => {
  const screen = await open({ chords: CHORDS_OFF });

  await expect.element(screen.getByRole('figure', { name: 'Drums' })).toBeVisible();
  await expect.element(screen.getByText('Notes to copy')).not.toBeInTheDocument();
  expect(screen.container.querySelectorAll('[data-outline], [data-lit]')).toHaveLength(0);
  await screen.getByRole('button', { name: /^Close/ }).click();
  await openMenu(screen);
  await button(screen, 'Export').click();
  await expect.element(screen.getByRole('link', { name: 'Open the page' })).toBeVisible();
});

test('with every drum None, the grid and the lane say so and there is no ⤢', async () => {
  const screen = await open({ drums: { ...DRUMS, bent: NONE_LEFT } });

  await expect.element(screen.getByRole('figure', { name: 'Drums' })).not.toBeInTheDocument();
  expect(screen.getByText('No drum plays.').elements()).toHaveLength(2);
  expect(lane(screen, 'drums').element().textContent).toContain('No drum plays.');
  expect(screen.container.querySelector('[data-focus-key="roll-drums"]')).toBeNull();
  expect(screen.container.querySelector('[data-focus-key="roll-chords"]')).not.toBeNull();
});

test('with a drum playing the lane has its ⤢', async () => {
  const screen = await open();

  await expect
    .poll(() => screen.container.querySelector('[data-focus-key="roll-drums"]'))
    .not.toBeNull();
});

test('a triplet beat’s drums open large, on their own cells and by their names', async () => {
  const screen = await renderApp({
    connectAudio: setup().connectAudio,
    store: store({ drums: { ...DRUMS, beat: 'shuffle' } }),
  });

  await screen.getByRole('button', { name: 'Larger drum notes' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Drum notes' })).toBeInTheDocument();

  const dialog = screen.getByRole('dialog').element();
  const textsOf = (selector: string) =>
    Array.from(dialog.querySelectorAll(selector), (each) =>
      each.textContent.replaceAll(/\s+/g, ' ').trim(),
    );
  const lines = () =>
    Array.from(dialog.querySelectorAll('path[data-line]'), (path) => path.getAttribute('d'))
      .join('')
      .split('M').length - 1;

  await expect
    .poll(() => textsOf('[data-pitch].key'))
    .toEqual(['Closed hat F♯1', 'Snare D1', 'Kick C1']);
  // Twelve cells in each of the two bars.
  await expect.poll(lines).toBe(24);
  await expect.poll(() => textsOf('li').join(' ')).toContain('Kick');
});

test.each([
  ['the only part that is on', CHORDS_OFF, false],
  ['beside the chords', DEFAULT_PARTS.chords, true],
])('Export with no drum left, %s', async (_how, chords, works) => {
  const screen = await renderApp({
    connectAudio: setup().connectAudio,
    store: store({ chords, drums: { ...DRUMS, bent: NONE_LEFT } }),
  });

  await openMenu(screen);
  await button(screen, 'Export').click();

  if (works) {
    await expect.element(screen.getByRole('link', { name: 'Open the page' })).toBeVisible();
  } else {
    await expect.element(button(screen, 'Open the page')).toBeDisabled();
    await expect.element(screen.getByText('No drum plays.').last()).toBeVisible();
  }
});
