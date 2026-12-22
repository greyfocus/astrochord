import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { TEST_SOUND_2, TEST_SOUND } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { ARP_MODES, isSeeded } from '$core/arpeggio';
import ArpControls from './ArpControls.svelte';
import Theme from './Theme.svelte';
import { ARP_MODE_GROUPS, ARP_MODE_HINTS, ARP_MODE_LABELS, ROLL_ARP_HINTS } from './part-copy';

function props(overrides: Partial<typeof DEFAULT_PARTS.arp> = {}, onchange = vi.fn()) {
  return {
    settings: { ...DEFAULT_PARTS.arp, ...overrides },
    sound: TEST_SOUND_2,
    sounds: [TEST_SOUND, TEST_SOUND_2],
    meter: '4/4' as const,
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
    .element(screen.getByText('Arpeggiator: Up · 1/8 · 1 octave · Normal · Second test sound'))
    .toBeVisible();
  await screen.rerender(
    props({ on: true, mode: 'up-down', octaves: 3, gate: 'long', rate: '1/16' }),
  );
  await expect
    .element(
      screen.getByText('Arpeggiator: Up and down · 1/16 · 3 octaves · Long · Second test sound'),
    )
    .toBeVisible();
  await screen.rerender(props({ on: true, octaves: 2 }));
  await expect.element(screen.getByText(/ · 2 octaves · /)).toBeVisible();
  await screen.rerender(props({ on: true, hits: 3 }));
  await expect
    .element(
      screen.getByText(
        'Arpeggiator: Up · 1/8 · 3 of 8 rhythm · 1 octave · Normal · Second test sound',
      ),
    )
    .toBeVisible();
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
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeDisabled();
  await screen.rerender(props({ hits: 3 }));
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).toBeDisabled();
  await screen.rerender(props({ on: true }));
  await expect.element(screen.getByRole('combobox', { name: 'Mode' })).toBeEnabled();
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeEnabled();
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

test('shows the common hints', async () => {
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
});

test('every mode shows its hint, and Random and Invent add the roll and seed hints', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  for (const mode of ARP_MODES) {
    await screen.rerender(props({ on: true, mode }));
    await expect.element(screen.getByText(ARP_MODE_HINTS[mode], { exact: true })).toBeVisible();

    const rolls = isSeeded(mode);

    expect(screen.container.querySelectorAll('.hint')).toHaveLength(rolls ? 8 : 6);
  }
});

test('the Mode menu has four option groups', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  const select = screen.getByRole('combobox', { name: 'Mode' }).element() as HTMLSelectElement;
  const groups = Array.from(select.querySelectorAll('optgroup'));

  expect(groups.map((g) => g.label)).toEqual(['Basic', 'Shapes', 'Classic figures', 'Generated']);
  expect(groups.map((g) => g.querySelectorAll('option').length)).toEqual([5, 6, 3, 2]);
});

test('choosing any mode, in any group, picks that mode', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpControls, props({ on: true }, onchange));

  await open(screen);

  for (const mode of [...ARP_MODES].reverse()) {
    await screen.getByRole('combobox', { name: 'Mode' }).selectOptions(ARP_MODE_LABELS[mode]);
    expect(onchange).toHaveBeenLastCalledWith({ mode });
  }
});

test('the menu shows the saved mode, in any group', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  for (const mode of ARP_MODES) {
    await screen.rerender(props({ on: true, mode }));
    await expect
      .element(screen.getByRole('combobox', { name: 'Mode' }))
      .toHaveValue(ARP_MODE_LABELS[mode]);
  }
});

test('every button group shows its name above its buttons', async () => {
  const screen = await render(ArpControls, props({ on: true }));

  await open(screen);

  for (const name of ['Rate', 'Octaves', 'Gate']) {
    await expect.element(screen.getByText(name, { exact: true })).toBeVisible();
    await expect.element(screen.getByRole('group', { name })).toBeVisible();
  }
});

test('Roll again shows in Random and Invent only', async () => {
  const onroll = vi.fn();
  const screen = await render(ArpControls, { ...props({ on: true }), onroll });
  const again = () => screen.getByRole('button', { name: 'Roll again' });

  await open(screen);
  await expect.element(again()).not.toBeInTheDocument();
  await screen.rerender({ ...props({ on: true, mode: 'random' }), onroll });
  await expect.element(screen.getByText(ROLL_ARP_HINTS.random)).toBeVisible();
  await again().click();
  expect(onroll).toHaveBeenCalledTimes(1);
  await screen.rerender({ ...props({ on: true, mode: 'invent' }), onroll });
  await expect.element(screen.getByText(ROLL_ARP_HINTS.invent)).toBeVisible();
  await again().click();
  expect(onroll).toHaveBeenCalledTimes(2);
});

test('the Seed box shows in Random and Invent only, and reports a typed seed', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpControls, props({ on: true }, onchange));
  const box = () => screen.getByRole('textbox', { name: 'Seed' });

  await open(screen);
  await expect.element(box()).not.toBeInTheDocument();

  for (const mode of ['random', 'invent'] as const) {
    await screen.rerender(props({ on: true, mode, seed: 9 }, onchange));
    await expect.element(box()).toHaveValue('9');
  }

  await box().fill('123');
  expect(onchange).toHaveBeenLastCalledWith({ seed: 123 });
});

test('the mode groups hold the modes in menu order', () => {
  expect(ARP_MODE_GROUPS.flatMap((g) => g.modes)).toEqual(ARP_MODES);
});

/** How see-through an element looks: its own opacity times that of everything around it. */
function seenOpacity(element: Element): number {
  let seen = 1;

  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    seen *= Number(getComputedStyle(node).opacity);
  }

  return seen;
}

test('the buttons of an off arpeggiator are dimmed once, not twice', async () => {
  await render(Theme);

  const screen = await render(ArpControls, props());

  await open(screen);

  const rate = screen.getByRole('button', { name: '1/16' }).element();

  expect(seenOpacity(rate)).toBe(0.5);
});
