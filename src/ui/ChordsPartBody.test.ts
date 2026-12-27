import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { PATTERN_IDS } from '$core/rhythm';
import { DEFAULT_PARTS } from '$state/parts';
import ChordsPartBody from './ChordsPartBody.svelte';

const SETTINGS = DEFAULT_PARTS.chords;
const steps = createRawSnippet(() => ({ render: () => '<p>The steps</p>' }));

function props(overrides: Partial<typeof SETTINGS> = {}, onchange = vi.fn()) {
  return {
    settings: { ...SETTINGS, ...overrides },
    onchange,
    onroll: vi.fn(),
    oninvent: vi.fn(),
    moreOpen: false,
    onmore: vi.fn(),
    steps,
  };
}

test('shows the steps', async () => {
  const screen = await render(ChordsPartBody, props());

  await expect.element(screen.getByText('The steps')).toBeVisible();
});

test('shows the voicing, the switch, and the rhythm', async () => {
  const screen = await render(
    ChordsPartBody,
    props({ voicing: 'open', voiceLeading: false, pattern: 'ballad' }),
  );

  await expect
    .element(screen.getByRole('button', { name: 'Open', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: 'Close', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect
    .element(screen.getByRole('switch', { name: 'Voice leading', exact: true }))
    .toHaveAttribute('aria-checked', 'false');
  await expect
    .element(screen.getByRole('combobox', { name: 'Rhythm' }))
    .toHaveDisplayValue('Ballad');
});

test('calls back with each change', async () => {
  const onchange = vi.fn();
  const screen = await render(ChordsPartBody, props({}, onchange));

  await screen.getByRole('button', { name: 'Spread', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ voicing: 'spread' });
  await screen.getByRole('switch', { name: 'Voice leading', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ voiceLeading: false });
  await screen.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Pulse');
  expect(onchange).toHaveBeenLastCalledWith({ pattern: 'pulse' });
});

test('lists the rhythms in three groups', async () => {
  const screen = await render(ChordsPartBody, props());
  const select = screen.getByRole('combobox', { name: 'Rhythm' }).element() as HTMLSelectElement;
  const groups = Array.from(select.querySelectorAll('optgroup'), (group) => [
    group.label,
    Array.from(group.querySelectorAll('option'), (option) => option.text),
  ]);

  expect(groups).toEqual([
    ['Held', ['Block', 'Tied', 'Ballad']],
    ['Stabs and pulses', ['Pulse', 'Offbeat stabs', 'Charleston', 'Push', 'Backbeat', 'Funk']],
    [
      'Broken',
      [
        'Boom-chick',
        'Broken chord',
        'Rocking',
        'Build-up',
        'Outside in',
        'Dotted',
        'Anchor',
        'Cascade',
        'Bounce',
        'Run and land',
        'Invent',
      ],
    ],
  ]);
});

test('shows the hints, and the hint of the chosen rhythm', async () => {
  const screen = await render(ChordsPartBody, props());

  await expect
    .element(
      screen.getByText(
        "Close keeps the notes within an octave; open spreads them wider; spread puts the root low on its own, like a pianist's left hand.",
      ),
    )
    .toBeVisible();
  await expect
    .element(
      screen.getByText(
        'Voice leading: each chord takes the shape nearest the one before, so the notes move as little as possible.',
      ),
    )
    .toBeVisible();

  const hints = {
    block: 'The whole chord, held for the bar.',
    pulse: 'The chord on every eighth note, stronger on the beat.',
    stabs: 'Short chords between the beats.',
    'boom-chick': 'The low note on the beat, the rest of the chord after it.',
    broken: "The chord's notes one at a time, from the bottom.",
    ballad: 'A low note held under soft repeated chords.',
    charleston:
      'One chord on the first beat, then a short one just ahead of a beat. Common in jazz and lo-fi.',
    push: "Groups that lean across the beat, as in pop and house. Matches the bass's Push.",
    backbeat: 'Short chords where the snare usually goes, as in soul and reggae.',
    funk: 'Short, uneven hits, mostly between the beats.',
    rocking: 'The low note and the rest of the chord take turns.',
    'build-up': 'The notes enter one by one, from the bottom, and keep ringing.',
    'outside-in': 'The lowest and highest notes together, answered by the ones between.',
    dotted: 'Evenly spaced strikes that drift across the beat.',
    anchor: 'The low note holds while the others float above it.',
    cascade: 'The notes fall quickly from the top and keep ringing, twice a bar.',
    bounce: 'The low note and short chords trade places between the beats.',
    'run-and-land': 'A quick run up to the whole chord, which then holds.',
    invent: "Makes up a broken pattern from the chord's notes that repeats every bar.",
  } as const;

  for (const [pattern, hint] of Object.entries(hints)) {
    await screen.rerender(props({ pattern: pattern as keyof typeof hints }));
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }
});

test('the voicing buttons show their name above them', async () => {
  const screen = await render(ChordsPartBody, props());

  await expect.element(screen.getByText('Voicing', { exact: true })).toBeVisible();
  await expect.element(screen.getByRole('group', { name: 'Voicing' })).toBeVisible();
});

test('the dice button rolls, with its hint', async () => {
  const onroll = vi.fn();
  const screen = await render(ChordsPartBody, { ...props(), onroll });

  await expect
    .element(screen.getByText('Picks a different voicing and rhythm pattern at random.'))
    .toBeVisible();
  await screen.getByRole('button', { name: 'Roll voicing and pattern' }).click();
  expect(onroll).toHaveBeenCalledTimes(1);
});

test('Invent another, with its hint, and More are shown for Invent only', async () => {
  const oninvent = vi.fn();
  const screen = await render(ChordsPartBody, { ...props({ pattern: 'invent' }), oninvent });
  const invent = screen.getByRole('button', { name: 'Invent another' });

  await expect
    .element(screen.getByText('Makes up a different pattern; it then repeats every bar.'))
    .toBeVisible();
  await invent.click();
  expect(oninvent).toHaveBeenCalledTimes(1);
  await expect.element(screen.getByRole('button', { name: 'More' })).toBeVisible();
  await screen.rerender(props({ pattern: 'broken' }));
  await expect.element(invent).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: 'More' })).not.toBeInTheDocument();
});

test('More names a seed that is not the default, and holds the Seed box', async () => {
  const onmore = vi.fn();
  const screen = await render(ChordsPartBody, { ...props({ pattern: 'invent' }), onmore });

  await expect.element(screen.getByRole('button', { name: 'More' })).not.toHaveTextContent('seed');
  await screen.getByRole('button', { name: 'More' }).click();
  expect(onmore).toHaveBeenCalledTimes(1);

  const onchange = vi.fn();

  await screen.rerender({ ...props({ pattern: 'invent', seed: 7 }, onchange), moreOpen: true });
  await expect.element(screen.getByRole('button', { name: 'More · seed 7' })).toBeVisible();
  await screen.getByRole('textbox', { name: 'Seed' }).fill('12');
  expect(onchange).toHaveBeenLastCalledWith({ seed: 12 });
});

const STRUM_HINTS = {
  off: 'Strum: off, so all the notes of a chord start together.',
  fast: 'Strum: the notes start one just after another, like a guitar.',
  slow: 'Strum: the notes roll upwards one by one, like a harp. Short chords use Fast.',
} as const;
const STRUM_BUTTONS = { off: 'Off', fast: 'Fast', slow: 'Slow' } as const;

test.each(['off', 'fast', 'slow'] as const)('Strum %s is pressed, with its hint', async (strum) => {
  const screen = await render(ChordsPartBody, props({ strum }));
  const group = screen.getByRole('group', { name: 'Strum' });

  await expect.element(screen.getByText(STRUM_HINTS[strum], { exact: true })).toBeVisible();

  for (const [value, name] of Object.entries(STRUM_BUTTONS)) {
    await expect
      .element(group.getByRole('button', { name, exact: true }))
      .toHaveAttribute('aria-pressed', String(value === strum));
  }
});

test('each Strum button calls back with its value', async () => {
  const onchange = vi.fn();
  const screen = await render(ChordsPartBody, props({ strum: 'fast' }, onchange));
  const group = screen.getByRole('group', { name: 'Strum' });

  for (const [strum, name] of Object.entries(STRUM_BUTTONS)) {
    await group.getByRole('button', { name, exact: true }).click();
    expect(onchange).toHaveBeenLastCalledWith({ strum });
  }
});

test('Strum is hidden for exactly the three rhythms that never strike two notes together', async () => {
  const screen = await render(ChordsPartBody, props());
  const hidden: string[] = [];

  for (const pattern of PATTERN_IDS) {
    await screen.rerender(props({ pattern }));

    if (screen.getByRole('group', { name: 'Strum' }).query() === null) hidden.push(pattern);
  }

  expect(hidden).toEqual(['broken', 'build-up', 'cascade']);
});

test('a hidden Strum is left as it is and shows again with another rhythm', async () => {
  const onchange = vi.fn();
  const screen = await render(ChordsPartBody, props({ strum: 'slow' }, onchange));

  await screen.rerender(props({ strum: 'slow', pattern: 'cascade' }, onchange));
  await expect.element(screen.getByText(STRUM_HINTS.slow)).not.toBeInTheDocument();
  await screen.rerender(props({ strum: 'slow', pattern: 'pulse' }, onchange));
  await expect
    .element(screen.getByRole('button', { name: 'Slow', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  expect(onchange).not.toHaveBeenCalled();
});
