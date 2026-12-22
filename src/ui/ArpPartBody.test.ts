import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import { ARP_MODES, isSeeded } from '$core/arpeggio';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import ArpPartBody from './ArpPartBody.svelte';
import { ARP_MODE_GROUPS, ARP_MODE_HINTS, ARP_MODE_LABELS, ROLL_ARP_HINTS } from './part-copy';
import Theme from './Theme.svelte';

const steps = createRawSnippet(() => ({ render: () => '<p>The steps</p>' }));
const BASIC = ['Up', 'Down', 'Up and down', 'Down and up', 'Up and down, ends twice'];
/** The hints of a part that draws no random notes, and More closed. */
const HINTS = 5;
/** A seeded mode adds the dice's hint. */
const SEEDED_HINTS = HINTS + 1;

function props(overrides: Partial<typeof DEFAULT_PARTS.arp> = {}, onchange = vi.fn()) {
  return {
    settings: { ...DEFAULT_PARTS.arp, ...overrides },
    sound: TEST_SOUND_2,
    sounds: [TEST_SOUND, TEST_SOUND_2],
    meter: '4/4' as const,
    onchange,
    onroll: vi.fn(),
    steps,
    moreOpen: false,
    onmore: vi.fn(),
  };
}

const button = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
  screen.getByRole('button', { name, exact: true });

const arp = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.getByRole('switch', { name: 'Arpeggiator' });

const others = (screen: Awaited<ReturnType<typeof render>>) =>
  screen.getByRole('combobox', { name: 'More orders' });

test('the controls under the switch are disabled while it is off', async () => {
  const off = { ...props(), moreOpen: true };
  const screen = await render(ArpPartBody, off);

  await expect.element(arp(screen)).toBeEnabled();
  await expect.element(button(screen, 'Up')).toBeDisabled();
  await expect.element(others(screen)).toBeDisabled();
  await expect.element(button(screen, '1/16')).toBeDisabled();
  await expect.element(button(screen, 'Long')).toBeDisabled();
  await expect.element(screen.getByRole('combobox', { name: 'Sound' })).toBeDisabled();
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeDisabled();
  await screen.rerender({ ...off, settings: { ...off.settings, hits: 3 } });
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).toBeDisabled();
  await screen.rerender({ ...off, settings: { ...off.settings, on: true } });
  await expect.element(button(screen, 'Up')).toBeEnabled();
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeEnabled();
  await expect.element(button(screen, '1/16')).toBeEnabled();
});

test('shows each control as set', async () => {
  const screen = await render(
    ArpPartBody,
    props({ on: true, mode: 'alberti', rate: '1/4', octaves: 2, gate: 'short' }),
  );

  await expect.element(arp(screen)).toHaveAttribute('aria-checked', 'true');
  await expect.element(others(screen)).toHaveDisplayValue('Alberti');

  for (const name of BASIC) {
    await expect.element(button(screen, name)).toHaveAttribute('aria-pressed', 'false');
  }

  await expect.element(button(screen, '1/4')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(button(screen, '2')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(button(screen, 'Short')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .element(screen.getByRole('combobox', { name: 'Sound' }))
    .toHaveDisplayValue('Second test sound');
});

test('calls back with each change', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpPartBody, props({ on: true }, onchange));

  await arp(screen).click();
  expect(onchange).toHaveBeenLastCalledWith({ on: false });
  await button(screen, 'Down and up').click();
  expect(onchange).toHaveBeenLastCalledWith({ mode: 'down-up' });
  await others(screen).selectOptions('Skip');
  expect(onchange).toHaveBeenLastCalledWith({ mode: 'skip' });
  await button(screen, '1/16').click();
  expect(onchange).toHaveBeenLastCalledWith({ rate: '1/16' });
  await button(screen, '3').click();
  expect(onchange).toHaveBeenLastCalledWith({ octaves: 3 });
  await button(screen, 'Long').click();
  expect(onchange).toHaveBeenLastCalledWith({ gate: 'long' });
  await screen.getByRole('combobox', { name: 'Sound' }).selectOptions('Test sound');
  expect(onchange).toHaveBeenLastCalledWith({ sound: TEST_SOUND.id });
});

test('Order has the Basic modes as buttons and the other groups under More ▾', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));
  const group = screen.getByRole('group', { name: 'Order' });

  expect(
    group
      .getByRole('button')
      .elements()
      .map((e) => e.textContent.trim()),
  ).toEqual(BASIC);
  await expect.element(button(screen, 'Up')).toHaveAttribute('aria-pressed', 'true');
  await expect.element(others(screen)).toHaveDisplayValue('More ▾');

  const select = others(screen).element() as HTMLSelectElement;
  const groups = Array.from(select.querySelectorAll('optgroup'));

  expect(groups.map((g) => g.label)).toEqual(['Shapes', 'Classic figures', 'Generated']);
  expect(groups.map((g) => g.querySelectorAll('option').length)).toEqual([6, 3, 2]);
});

test('choosing any mode picks that mode', async () => {
  const onchange = vi.fn();
  const screen = await render(ArpPartBody, props({ on: true }, onchange));

  for (const mode of [...ARP_MODES].reverse()) {
    const name = ARP_MODE_LABELS[mode];

    if (BASIC.includes(name)) await button(screen, name).click();
    else await others(screen).selectOptions(name);
    expect(onchange).toHaveBeenLastCalledWith({ mode });
  }
});

test('choosing Converge from More ▾ presses no Basic button, and back again', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));

  await screen.rerender(props({ on: true, mode: 'converge' }));
  await expect.element(others(screen)).toHaveDisplayValue('Converge');

  for (const name of BASIC) {
    await expect.element(button(screen, name)).toHaveAttribute('aria-pressed', 'false');
  }

  await screen.rerender(props({ on: true, mode: 'down' }));
  await expect.element(others(screen)).toHaveDisplayValue('More ▾');
});

test('shows the purpose and the hints', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));

  for (const hint of [
    "Play an arpeggio. The chord's notes one at a time, in a pattern.",
    'Rate: how often a new note starts. 1/16 is the fastest.',
    'Octaves: how many octaves the notes climb before starting again from the bottom.',
    'Gate: how long each note is held before the next one.',
  ]) {
    await expect.element(screen.getByText(hint, { exact: true })).toBeVisible();
  }
});

test('every mode shows its hint, and Random and Invent add the roll hint', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));

  for (const mode of ARP_MODES) {
    await screen.rerender(props({ on: true, mode }));
    await expect.element(screen.getByText(ARP_MODE_HINTS[mode], { exact: true })).toBeVisible();
    expect(screen.container.querySelectorAll('.hint')).toHaveLength(
      isSeeded(mode) ? SEEDED_HINTS : HINTS,
    );
  }
});

test('every button group shows its name above its buttons', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));

  for (const name of ['Order', 'Rate', 'Octaves', 'Gate']) {
    await expect.element(screen.getByText(name, { exact: true })).toBeVisible();
    await expect.element(screen.getByRole('group', { name })).toBeVisible();
  }
});

test('Roll again shows in Random and Invent only', async () => {
  const onroll = vi.fn();
  const screen = await render(ArpPartBody, { ...props({ on: true }), onroll });
  const again = () => screen.getByRole('button', { name: 'Roll again' });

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

test('More is closed until opened, and then holds Hits, Rotate and the pattern', async () => {
  const given = props({ on: true, hits: 3 });
  const screen = await render(ArpPartBody, given);
  const more = () => screen.getByRole('button', { name: /^More(?! orders)/ });

  await expect.element(more()).toHaveTextContent('More ▸ · 3 of 8 rhythm');
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).not.toBeInTheDocument();
  await more().click();
  expect(given.onmore).toHaveBeenCalledTimes(1);
  await screen.rerender({ ...given, moreOpen: true });
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeVisible();
  await expect.element(screen.getByRole('combobox', { name: 'Rotate' })).toBeVisible();
  await expect.element(screen.getByRole('img', { name: /^Plays steps/ })).toBeVisible();
});

test('More holds the Seed box in Random and Invent only, and reports a typed seed', async () => {
  const onchange = vi.fn();
  const open = (mode: 'up' | 'random' | 'invent') => ({
    ...props({ on: true, mode, seed: 9 }, onchange),
    moreOpen: true,
  });
  const screen = await render(ArpPartBody, open('up'));
  const box = () => screen.getByRole('textbox', { name: 'Seed' });

  await expect.element(box()).not.toBeInTheDocument();

  for (const mode of ['random', 'invent'] as const) {
    await screen.rerender(open(mode));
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

  const screen = await render(ArpPartBody, props());
  const rate = screen.getByRole('button', { name: '1/16' }).element();

  expect(seenOpacity(rate)).toBe(0.5);
});

test('the orders menu shows More ▾ with no arrow of its own', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));
  const select = others(screen).element() as HTMLSelectElement;

  await expect.element(others(screen)).toHaveDisplayValue('More ▾');
  expect(getComputedStyle(select).appearance).toBe('none');
});

test('an order chosen from More ▾ keeps one arrow, outside its name', async () => {
  const screen = await render(ArpPartBody, props({ on: true }));
  const arrow = () => screen.container.querySelector('.order .arrow');

  // The unchosen menu's own words carry the arrow.
  expect(arrow()).toBeNull();
  await screen.rerender(props({ on: true, mode: 'converge' }));
  expect(arrow()?.textContent).toBe('▾');
  expect(arrow()?.getAttribute('aria-hidden')).toBe('true');

  const box = (arrow() as Element).getBoundingClientRect();
  const select = others(screen).element().getBoundingClientRect();

  expect(box.right).toBeLessThanOrEqual(select.right);
  expect(box.left).toBeGreaterThan(select.left);
});
