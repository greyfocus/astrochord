import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { TEST_SOUND_2, TEST_SOUND } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { ARP_MODES } from '$core/arpeggio';
import ArpControls from './ArpControls.svelte';
import { ARP_MODE_LABELS } from './part-copy';

function props(overrides: Partial<typeof DEFAULT_PARTS.arp> = {}, onchange = vi.fn()) {
  return {
    settings: { ...DEFAULT_PARTS.arp, ...overrides },
    sound: TEST_SOUND_2,
    sounds: [TEST_SOUND, TEST_SOUND_2],
    onchange,
    onroll: vi.fn(),
  };
}

async function open(screen: Awaited<ReturnType<typeof render>>): Promise<void> {
  await screen.getByText(/^Arpeggiator:/).click();
}

test('the summary says off, or names the settings', async () => {
  const screen = await render(ArpControls, props());

  await expect.element(screen.getByText('Arpeggiator: off')).toBeVisible();
  await screen.rerender(props({ on: true }));
  await expect
    .element(screen.getByText('Arpeggiator: Up, 1/8, 1 octave, Normal, Second test sound'))
    .toBeVisible();
  await screen.rerender(
    props({ on: true, mode: 'up-down', octaves: 3, gate: 'long', rate: '1/16' }),
  );
  await expect
    .element(screen.getByText('Arpeggiator: Up and down, 1/16, 3 octaves, Long, Second test sound'))
    .toBeVisible();
  await screen.rerender(props({ on: true, octaves: 2 }));
  await expect.element(screen.getByText(/, 2 octaves, /)).toBeVisible();
});

test('the controls under the switch are disabled while it is off', async () => {
  const screen = await render(ArpControls, props());

  await open(screen);
  await expect
    .element(screen.getByRole('button', { name: 'Arpeggiator', exact: true }))
    .toBeEnabled();
  await expect.element(screen.getByRole('combobox', { name: 'Mode' })).toBeDisabled();
  await expect.element(screen.getByRole('button', { name: '1/16', exact: true })).toBeDisabled();
  await expect.element(screen.getByRole('button', { name: 'Long', exact: true })).toBeDisabled();
  await expect.element(screen.getByRole('combobox', { name: 'Sound' })).toBeDisabled();
  await screen.rerender(props({ on: true }));
  await expect.element(screen.getByRole('combobox', { name: 'Mode' })).toBeEnabled();
  await expect.element(screen.getByRole('button', { name: '1/16', exact: true })).toBeEnabled();
});

test('shows each control as set', async () => {
  const screen = await render(
    ArpControls,
    props({ on: true, mode: 'alberti', rate: '1/4', octaves: 2, gate: 'short' }),
  );

  await open(screen);
  await expect
    .element(screen.getByRole('button', { name: 'Arpeggiator', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('combobox', { name: 'Mode' }))
    .toHaveDisplayValue('Alberti');
  await expect
    .element(screen.getByRole('button', { name: '1/4', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: '2', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('button', { name: 'Short', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('combobox', { name: 'Sound' }))
    .toHaveDisplayValue('Second test sound');
});

test('calls back with each change', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpControls, props({ on: true }, onchange));

  await open(screen);
  await screen.getByRole('button', { name: 'Arpeggiator', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ on: false });
  await screen.getByRole('combobox', { name: 'Mode' }).selectOptions('Skip');
  expect(onchange).toHaveBeenLastCalledWith({ mode: 'skip' });
  await screen.getByRole('button', { name: '1/16', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ rate: '1/16' });
  await screen.getByRole('button', { name: '3', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ octaves: 3 });
  await screen.getByRole('button', { name: 'Long', exact: true }).click();
  expect(onchange).toHaveBeenLastCalledWith({ gate: 'long' });
  await screen.getByRole('combobox', { name: 'Sound' }).selectOptions('Test sound');
  expect(onchange).toHaveBeenLastCalledWith({ sound: TEST_SOUND.id });
});

test('lists the modes in menu order', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  const select = screen.getByRole('combobox', { name: 'Mode' }).element() as HTMLSelectElement;

  expect(Array.from(select.options, (o) => o.text)).toEqual(
    ARP_MODES.map((m) => ARP_MODE_LABELS[m]),
  );
});

test('shows the hints, with one for the modes that have one', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  for (const hint of [
    "An arpeggiator plays the chord's notes one after another.",
    'Rate: how often a new note starts. 1/16 is the fastest.',
    'Octaves: how many octaves the notes climb before starting again from the bottom.',
    'Gate: how long each note is held before the next one.',
  ]) {
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }

  const modes = {
    random: "The chord's notes in a shuffled order that repeats every loop.",
    alberti: 'Low, high, middle, high: a classic piano accompaniment.',
    pedal: 'The root between each of the other notes.',
    skip: 'Every other note, stepping up.',
    converge: 'From the outside notes inwards: lowest, highest, then the next pair.',
    threes: 'Groups of 3, 3 and 2 notes from the bottom, so it pushes across the beat.',
  } as const;

  for (const [mode, hint] of Object.entries(modes)) {
    await screen.rerender(props({ on: true, mode: mode as keyof typeof modes }));
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }

  await screen.rerender(props({ on: true, mode: 'down' }));
  expect(screen.container.querySelectorAll('.hint')).toHaveLength(4);
});

test('every button group shows its name above its buttons', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  for (const name of ['Rate', 'Octaves', 'Gate']) {
    await expect.element(screen.getByText(name, { exact: true })).toBeVisible();
    await expect.element(screen.getByRole('group', { name })).toBeVisible();
  }
});

test('Roll again shows in Random mode only', async () => {
  const onroll = vi.fn();
  const screen = await render(ArpControls, { ...props({ on: true }), onroll });
  const again = () => screen.getByRole('button', { name: 'Roll again' });

  await open(screen);
  await expect.element(again()).not.toBeInTheDocument();
  await screen.rerender({ ...props({ on: true, mode: 'random' }), onroll });
  await expect
    .element(screen.getByText('Shuffles the random notes again; they then repeat every loop.'))
    .toBeVisible();
  await again().click();
  expect(onroll).toHaveBeenCalledTimes(1);
});
