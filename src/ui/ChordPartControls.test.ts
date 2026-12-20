import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import ChordPartControls from './ChordPartControls.svelte';

const SETTINGS = DEFAULT_PARTS.chords;

function props(overrides: Partial<typeof SETTINGS> = {}, onchange = vi.fn()) {
  return {
    settings: { ...SETTINGS, ...overrides },
    sound: TEST_SOUND,
    sounds: [TEST_SOUND, TEST_SOUND_2],
    onchange,
    onroll: vi.fn(),
  };
}

async function open(screen: Awaited<ReturnType<typeof render>>): Promise<void> {
  await screen.getByText(/^Chord part:/).click();
}

test('the summary names the settings and ends with voice leading while it is on', async () => {
  const screen = await render(ChordPartControls, props());

  await expect
    .element(screen.getByText('Chord part: Close · Block · Test sound · voice leading'))
    .toBeVisible();
  await screen.rerender(props({ voicing: 'spread', pattern: 'boom-chick', voiceLeading: false }));
  await expect
    .element(screen.getByText('Chord part: Spread · Boom-chick · Test sound'))
    .toBeVisible();
});

test('is closed until the summary is tapped', async () => {
  const screen = await render(ChordPartControls, props());

  expect(screen.container.querySelector('details')?.open).toBe(false);
  await open(screen);
  expect(screen.container.querySelector('details')?.open).toBe(true);
});

test('shows the voicing, the switch, the rhythm and the sound as set', async () => {
  const screen = await render(
    ChordPartControls,
    props({ voicing: 'open', voiceLeading: false, pattern: 'ballad' }),
  );

  await open(screen);
  await expect
    .element(screen.getByRole('button', { name: 'Open', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: 'Close', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect
    .element(screen.getByRole('button', { name: 'Voice leading', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
  await expect
    .element(screen.getByRole('combobox', { name: 'Rhythm' }))
    .toHaveDisplayValue('Ballad');
  await expect
    .element(screen.getByRole('combobox', { name: 'Sound' }))
    .toHaveDisplayValue('Test sound');
});

test('calls back with each change', async () => {
  const onchange = vi.fn();
  const screen = await render(ChordPartControls, props({}, onchange));

  await open(screen);
  await screen.getByRole('button', { name: 'Spread', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ voicing: 'spread' });
  await screen.getByRole('button', { name: 'Voice leading', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ voiceLeading: false });
  await screen.getByRole('combobox', { name: 'Rhythm' }).selectOptions('Pulse');
  expect(onchange).toHaveBeenLastCalledWith({ pattern: 'pulse' });
  await screen.getByRole('combobox', { name: 'Sound' }).selectOptions('Second test sound');
  expect(onchange).toHaveBeenLastCalledWith({ sound: TEST_SOUND_2.id });
});

test('lists the six rhythms', async () => {
  const screen = await render(ChordPartControls, props());

  await open(screen);

  const select = screen.getByRole('combobox', { name: 'Rhythm' }).element() as HTMLSelectElement;

  expect(Array.from(select.options, (o) => o.text)).toEqual([
    'Block',
    'Pulse',
    'Offbeat stabs',
    'Boom-chick',
    'Broken chord',
    'Ballad',
  ]);
});

test('shows the hints, and the hint of the chosen rhythm', async () => {
  const screen = await render(ChordPartControls, props());

  await open(screen);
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
  } as const;

  for (const [pattern, hint] of Object.entries(hints)) {
    await screen.rerender(props({ pattern: pattern as keyof typeof hints }));
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }
});

test('the voicing buttons show their name above them', async () => {
  const screen = await render(ChordPartControls, props());

  await open(screen);
  await expect.element(screen.getByText('Voicing', { exact: true })).toBeVisible();
  await expect.element(screen.getByRole('group', { name: 'Voicing' })).toBeVisible();
});

test('the dice button rolls, with its hint', async () => {
  const onroll = vi.fn();
  const screen = await render(ChordPartControls, { ...props(), onroll });

  await open(screen);
  await expect
    .element(screen.getByText('Picks a different voicing and rhythm pattern at random.'))
    .toBeVisible();
  await screen.getByRole('button', { name: 'Roll voicing and pattern' }).click();
  expect(onroll).toHaveBeenCalledTimes(1);
});
