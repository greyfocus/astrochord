import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';

import { BEAT_IDS } from '$core/drums';
import type { BeatId } from '$core/drums';
import type { Meter } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { DrumPartSettings } from '$state/parts';

import { BEAT_LABELS, beatHint } from './drum-copy.js';
import DrumPartBody from './DrumPartBody.svelte';
import { expectInOrder } from './order-fixtures';

const steps = createRawSnippet(() => ({ render: () => '<p>The steps</p>' }));

function props(overrides: Partial<DrumPartSettings> = {}, meter: Meter = '4/4') {
  return {
    settings: { ...DEFAULT_PARTS.drums, on: true, ...overrides },
    meter,
    onchange: vi.fn(),
    onroll: vi.fn(),
    oninvent: vi.fn(),
    steps,
    moreOpen: false,
    onmore: vi.fn(),
  };
}

type Screen = Awaited<ReturnType<typeof render>>;

const menu = (screen: Screen) => screen.getByRole('combobox', { name: 'Beat' });
const button = (screen: Screen, name: string | RegExp) =>
  screen.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

/** The spec's hints, word for word, each after the beat's name. */
const HINTS: Readonly<Record<BeatId, string>> = {
  'four-on-the-floor': 'Four on the floor: the kick on every beat, as in house and disco.',
  'two-step': 'Two-step: skips the kick on some beats, as in UK garage.',
  dembow: 'Dembow: a snare that pulls against a steady kick, as in reggaeton.',
  rock: 'Rock beat: a steady kick and snare under even hats. It fits nearly anything.',
  'half-time': 'Half-time: one snare in the bar, so the loop feels slower and heavier.',
  funk: 'Funk: busy hats and a kick that dodges the beat.',
  breakbeat: 'Breakbeat: a restless snare over a broken kick, as in drum and bass.',
  shuffle: 'Shuffle: long and short in turn, three to a beat, as in blues.',
  'boom-bap': 'Boom bap: a heavy kick and a sharp snare, as in nineties hip-hop.',
  sparse: 'Sparse: few hits and a soft click, for slow loops.',
  bossa: 'Bossa: a clicking rhythm over a kick that sways, as in bossa nova.',
  'one-drop': 'One drop: nothing on the first beat but hats, and the weight later, as in reggae.',
  'swing-ride': 'Swing ride: the jazz drummer’s cymbal, three to a beat, over a barely heard kick.',
  invent: 'Invent: makes up a beat of its own.',
};
const TRIPLETS = ' Triplet rates of the arpeggiator move with it, and Swing leaves it as it is.';

test.each(BEAT_IDS)('the hint of %s, with the line on triplets where it belongs', (beat) => {
  const triplets = beat === 'shuffle' || beat === 'swing-ride';
  const plain = HINTS[beat];

  expect(beatHint(beat, '4/4')).toBe(triplets ? plain + TRIPLETS : plain);
  expect(beatHint(beat, '3/4')).toBe(triplets ? plain + TRIPLETS : plain);
  expect(beatHint(beat, '6/8')).toBe(plain);
});

test('the Beat menu has the beats in their groups, Invent last, and shows the hint', async () => {
  const screen = await render(DrumPartBody, props({ beat: 'boom-bap' }));
  const select = menu(screen).element() as HTMLSelectElement;
  const groups = Array.from(select.querySelectorAll('optgroup'), (group) => [
    group.label,
    Array.from(group.querySelectorAll('option'), (option) => option.text),
  ]);

  expect(groups).toEqual([
    ['Club', ['Four on the floor', 'Two-step', 'Dembow']],
    ['Band', ['Rock beat', 'Half-time', 'Funk', 'Breakbeat', 'Shuffle']],
    ['Laid back', ['Boom bap', 'Sparse', 'Bossa', 'One drop', 'Swing ride', 'Invent']],
  ]);
  await expect.element(menu(screen)).toHaveDisplayValue('Boom bap');
  await expect.element(screen.getByText(HINTS['boom-bap'])).toBeVisible();
});

test('a choice, the roll and Invent another call back', async () => {
  const given = props({ beat: 'invent' });
  const screen = await render(DrumPartBody, given);

  await menu(screen).selectOptions(BEAT_LABELS.bossa);
  expect(given.onchange).toHaveBeenLastCalledWith({ beat: 'bossa' });
  await button(screen, 'Invent another').click();
  expect(given.oninvent).toHaveBeenCalledOnce();
  await button(screen, 'Roll a new beat').click();
  expect(given.onroll).toHaveBeenCalledOnce();
  await button(screen, /^More/).click();
  expect(given.onmore).toHaveBeenCalledOnce();
});

test('Beat, its hint, Invent another, the steps, the roll and More stand in that order', async () => {
  const screen = await render(DrumPartBody, props({ beat: 'invent' }));

  expectInOrder(
    ...[
      menu(screen),
      screen.getByText(HINTS.invent),
      button(screen, 'Invent another'),
      screen.getByText('The steps'),
      button(screen, 'Roll a new beat'),
      screen.getByText('Picks a different beat at random.'),
      button(screen, /^More/),
    ].map((found) => found.element()),
  );
});

test('Invent another is only for Invent', async () => {
  const screen = await render(DrumPartBody, props({ beat: 'rock' }));

  await expect.element(button(screen, 'Invent another')).not.toBeInTheDocument();
});

test.each([
  ['one drum', [{ drum: 'kick', hits: 5, rotate: 2 }], 'More ▸ · Kick 5 of 16'],
  ['a drum silenced', [{ drum: 'kick', hits: 0, rotate: 0 }], 'More ▸ · Kick off'],
  [
    'several drums',
    [
      { drum: 'kick', hits: 5, rotate: 2 },
      { drum: 'snare', hits: 0, rotate: 0 },
    ],
    'More ▸ · Kick, Snare bent',
  ],
  ['None on a drum the beat lacks', [{ drum: 'ride', hits: 0, rotate: 0 }], 'More ▸'],
  [
    'such a drum beside another',
    [
      { drum: 'kick', hits: 5, rotate: 0 },
      { drum: 'ride', hits: 0, rotate: 0 },
    ],
    'More ▸ · Kick 5 of 16',
  ],
  ['nothing bent', [], 'More ▸'],
] as const)('More closed names %s', async (_what, bent, label) => {
  const screen = await render(DrumPartBody, props({ bent }));

  expect(button(screen, /^More/).element().textContent.replace(/\s+/g, ' ').trim()).toBe(label);
});

test.each([
  ['nothing with the usual seed', { beat: 'invent', seed: 1 }, 'More ▸'],
  ['another seed', { beat: 'invent', seed: 77 }, 'More ▸ · seed 77'],
  [
    'another seed after a bend',
    { beat: 'invent', seed: 77, bent: [{ drum: 'kick', hits: 5, rotate: 0 }] },
    'More ▸ · Kick 5 of 16 · seed 77',
  ],
  ['no seed of a written beat', { beat: 'rock', seed: 77 }, 'More ▸'],
] as const)('More closed with Invent names %s', async (_what, settings, label) => {
  const screen = await render(DrumPartBody, props(settings));

  expect(button(screen, /^More/).element().textContent.replace(/\s+/g, ' ').trim()).toBe(label);
});

test('More closed counts in the bar’s own cells', async () => {
  const bent = [{ drum: 'kick', hits: 16, rotate: 0 }] as const;
  const screen = await render(DrumPartBody, props({ bent }, '3/4'));

  expect(button(screen, /^More/).element().textContent).toMatch(/Kick 12 of 12\s*$/);
});

test('More open holds the lines of the drums, and the Seed with Invent alone', async () => {
  const written = await render(DrumPartBody, { ...props(), moreOpen: true });

  await expect.element(written.getByRole('group', { name: 'Kick' })).toBeVisible();
  await expect.element(written.getByRole('textbox', { name: 'Seed' })).not.toBeInTheDocument();
  await written.unmount();

  const given = { ...props({ beat: 'invent', seed: 7 }), moreOpen: true };
  const invented = await render(DrumPartBody, given);
  const seed = invented.getByRole('textbox', { name: 'Seed' });

  await expect.element(seed).toHaveValue('7');
  await seed.fill('12');
  expect(given.onchange).toHaveBeenLastCalledWith({ seed: 12 });
});
