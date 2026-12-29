import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { expectInOrder } from './order-fixtures';
import { PART_PURPOSES } from './part-copy';
import { partProps as props } from './part-fixtures';
import PartNotes from './PartNotes.svelte';
import Theme from './Theme.svelte';

const ARP_ON: Partial<Parts> = { arp: { ...DEFAULT_PARTS.arp, on: true } };

type Screen = Awaited<ReturnType<typeof render>>;

const chip = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

const notesRow = (screen: Screen) => screen.getByRole('button', { name: 'Notes to copy' });

const listed = (screen: Screen) =>
  [...screen.container.querySelectorAll('.notes li')].map((li) => li.textContent.trim());

test('the chord part shows its settings, the shown bar’s steps and the dice', async () => {
  const screen = await render(PartNotes, props('chords', ARP_ON));

  await expect.element(screen.getByRole('group', { name: 'Voicing' })).toBeVisible();
  await expect.element(screen.getByRole('combobox', { name: 'Rhythm' })).toBeVisible();
  await expect.element(screen.getByRole('heading', { name: 'Steps in one bar' })).toBeVisible();
  await expect.element(screen.getByText('Chord part, bar 1 of 2')).toBeVisible();
  await expect.element(chip(screen, 'Roll voicing and pattern')).toBeVisible();
});

test('Notes to copy is closed until tapped, and lists the chord part alone', async () => {
  const screen = await render(PartNotes, props('chords', ARP_ON));

  expect(listed(screen)).toEqual([]);
  await notesRow(screen).click();
  expect(listed(screen)).toEqual(['C · I: C3 E3 G3', 'G · V: B2 D3 G3']);
});

test('an arpeggiator that is on lists its own notes and shows its own steps', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartNotes, given);

  await expect.element(screen.getByText('Arpeggiator, bar 1 of 2')).toBeVisible();
  await notesRow(screen).click();
  expect(listed(screen)).toEqual(['C · I: C4 E4 G4', 'G · V: G4 B4 D5']);
});

test('with no chords there are no steps or notes', async () => {
  const screen = await render(PartNotes, props('chords', {}, []));

  expect(screen.getByRole('heading', { name: 'Steps in one bar' }).elements()).toHaveLength(0);
  expect(notesRow(screen).elements()).toHaveLength(0);
});

test('wide has no Notes to copy row: the notes are under the keyboard', async () => {
  const screen = await render(PartNotes, { ...props('chords'), wide: true });

  expect(notesRow(screen).elements()).toHaveLength(0);
});

test('More opens and closes, and the visit remembers it', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartNotes, given);

  await chip(screen, 'More').click();
  expect(given.reveal.moreOpen.arp).toBe(true);
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeVisible();
  await screen.unmount();

  const again = await render(PartNotes, given);

  await expect.element(again.getByRole('combobox', { name: 'Hits' })).toBeVisible();
  await chip(again, 'More').click();
  expect(given.reveal.moreOpen.arp).toBe(false);
});

test('a change in a body reaches the studio', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartNotes, given);

  await chip(screen, 'Down').click();
  expect(given.studio.parts.arp.mode).toBe('down');
  await screen.rerender({ ...given, part: 'chords' });
  await chip(screen, 'Spread').click();
  expect(given.studio.parts.chords.voicing).toBe('spread');
});

const PART_CASES = [
  { part: 'chords', name: 'Chord part', setting: 'Spread' },
  { part: 'arp', name: 'Arpeggiator', setting: 'Down' },
] as const;

const partsOff = {
  chords: { chords: { ...DEFAULT_PARTS.chords, on: false } },
  arp: {},
} as const;

test.each(PART_CASES)(
  'the $part notes begin with their switch, then the purpose, and have nothing of the sound',
  async ({ part, name }) => {
    const screen = await render(PartNotes, props(part, ARP_ON));
    const toggle = screen.getByRole('switch', { name, exact: true });

    await expect.element(toggle).toHaveAttribute('aria-checked', 'true');
    expectInOrder(
      toggle.element(),
      screen.getByText(PART_PURPOSES[part]).element(),
      screen.getByRole('group', { name: part === 'chords' ? 'Voicing' : 'Order' }).element(),
    );

    for (const gone of [
      screen.getByRole('button', { name: /^Sound:/ }),
      screen.getByRole('slider', { name: 'Level' }),
      screen.getByRole('group', { name: 'Shape' }),
    ])
      expect(gone.elements()).toHaveLength(0);
  },
);

test.each(PART_CASES)('the $part switch reaches the studio', async ({ part, name }) => {
  const given = props(part, ARP_ON);
  const screen = await render(PartNotes, given);
  const toggle = screen.getByRole('switch', { name, exact: true });

  await toggle.click();
  expect(given.studio.partsOn[part]).toBe(false);
  await expect.element(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  expect(given.studio.partsOn[part]).toBe(true);
});

test.each(PART_CASES)(
  'off, the $part settings are disabled, and there are no steps or notes',
  async ({ part, name, setting }) => {
    const screen = await render(PartNotes, props(part, partsOff[part]));

    await expect
      .element(screen.getByRole('switch', { name, exact: true }))
      .toHaveAttribute('aria-checked', 'false');
    await expect.element(chip(screen, setting)).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Steps in one bar' }).elements()).toHaveLength(0);
    expect(notesRow(screen).elements()).toHaveLength(0);
  },
);

test('off, every control of the arpeggiator is disabled, those under More too', async () => {
  const given = props('arp', { arp: { ...DEFAULT_PARTS.arp, hits: 3 } });

  given.reveal.moreOpen.arp = true;

  const screen = await render(PartNotes, given);

  for (const name of ['Up', '3', 'Long']) {
    await expect.element(chip(screen, name)).toBeDisabled();
  }

  for (const name of ['More orders', 'Rate', 'Hits', 'Rotate']) {
    await expect.element(screen.getByRole('combobox', { name })).toBeDisabled();
  }
});

/** How see-through an element looks: its own opacity times that of everything around it. */
function seenOpacity(element: Element): number {
  let seen = 1;

  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    seen *= Number(getComputedStyle(node).opacity);
  }

  return seen;
}

test('the buttons of an off part are dimmed once, not twice', async () => {
  await render(Theme);

  const screen = await render(PartNotes, props('arp'));

  expect(seenOpacity(chip(screen, 'Long').element())).toBe(0.5);
});
