import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import type { Part } from '$core/arrangement';
import type { Degree } from '$core/theory';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import type { Parts } from '$state/parts';
import { setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { controls } from './conductor-fixtures';
import { PART_PURPOSES } from './part-copy';
import { Conductor } from './conductor.svelte.js';
import PartSheet from './PartSheet.svelte';
import { Reveal } from './reveal.svelte.js';
import Theme from './Theme.svelte';
import { studioOf } from './views-fixtures';

const ARP_ON: Partial<Parts> = { arp: { ...DEFAULT_PARTS.arp, on: true } };

function props(part: Part, parts: Partial<Parts> = {}, degrees: readonly Degree[] = [1, 5]) {
  const studio = studioOf(degrees, parts);
  const link = new AudioLink(setup().connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();

  return {
    part,
    studio,
    conductor,
    reveal,
    ...controls(link, studio, conductor, reveal),
    wide: false,
    onpart: vi.fn(),
  };
}

type Screen = Awaited<ReturnType<typeof render>>;

/** Each element comes before the next one on the page. */
function expectInOrder(...elements: Element[]): void {
  elements.slice(1).forEach((next, i) => {
    const before = elements[i] as Element;

    expect(before.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
}

const chip = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

const notesRow = (screen: Screen) => screen.getByRole('button', { name: 'Notes to copy' });

const listed = (screen: Screen) =>
  [...screen.container.querySelectorAll('.notes li')].map((li) => li.textContent.trim());

test('the row of parts marks this one and asks for another', async () => {
  const given = props('chords');
  const screen = await render(PartSheet, given);
  const row = screen.getByRole('group', { name: 'Parts' });

  await expect
    .element(row.getByRole('button', { name: 'Chords · on' }))
    .toHaveAttribute('aria-pressed', 'true');
  await row.getByRole('button', { name: 'Arp · off' }).click();
  expect(given.onpart).toHaveBeenCalledWith('arp');
});

test('the chord part shows its sound, settings, the shown bar’s steps and the dice', async () => {
  const screen = await render(PartSheet, props('chords', ARP_ON));

  await expect.element(chip(screen, 'Arp · on')).toBeVisible();
  await expect.element(chip(screen, 'Sound: Test sound')).toBeVisible();
  await expect.element(screen.getByRole('group', { name: 'Voicing' })).toBeVisible();
  await expect.element(screen.getByRole('combobox', { name: 'Rhythm' })).toBeVisible();
  await expect.element(screen.getByRole('heading', { name: 'Steps in one bar' })).toBeVisible();
  await expect.element(screen.getByText('Chord part, bar 1 of 2')).toBeVisible();
  await expect.element(chip(screen, 'Roll voicing and pattern')).toBeVisible();
});

test('Notes to copy is closed until tapped, and lists the chord part alone', async () => {
  const screen = await render(PartSheet, props('chords', ARP_ON));

  expect(listed(screen)).toEqual([]);
  await notesRow(screen).click();
  expect(listed(screen)).toEqual(['C · I: C3 E3 G3', 'G · V: B2 D3 G3']);
});

test('an arpeggiator that is on lists its own notes and shows its own steps', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartSheet, given);

  await expect.element(screen.getByText('Arpeggiator, bar 1 of 2')).toBeVisible();
  await notesRow(screen).click();
  expect(listed(screen)).toEqual(['C · I: C4 E4 G4', 'G · V: G4 B4 D5']);
});

test('with no chords there are no steps or notes', async () => {
  const screen = await render(PartSheet, props('chords', {}, []));

  expect(screen.getByRole('heading', { name: 'Steps in one bar' }).elements()).toHaveLength(0);
  expect(notesRow(screen).elements()).toHaveLength(0);
});

test('wide has no Notes to copy row: the notes are under the keyboard', async () => {
  const screen = await render(PartSheet, { ...props('chords'), wide: true });

  expect(notesRow(screen).elements()).toHaveLength(0);
});

test('a replaced sound is said above the Sound control', async () => {
  const replaced = { chords: { ...DEFAULT_PARTS.chords, sound: 'harpsichord' } } as const;
  const screen = await render(PartSheet, props('chords', replaced as Partial<Parts>));
  const notice = screen.getByText('Test sound is playing instead.');

  await expect.element(notice).toBeVisible();
  expectInOrder(
    screen.getByText(PART_PURPOSES.chords).element(),
    notice.element(),
    chip(screen, 'Sound: Test sound').element(),
  );
});

test('More opens and closes, and the visit remembers it', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartSheet, given);

  await chip(screen, 'More').click();
  expect(given.reveal.moreOpen.arp).toBe(true);
  await expect.element(screen.getByRole('combobox', { name: 'Hits' })).toBeVisible();
  await screen.unmount();

  const again = await render(PartSheet, given);

  await expect.element(again.getByRole('combobox', { name: 'Hits' })).toBeVisible();
  await chip(again, 'More').click();
  expect(given.reveal.moreOpen.arp).toBe(false);
});

test('a change in a body reaches the studio', async () => {
  const given = props('arp', ARP_ON);
  const screen = await render(PartSheet, given);

  await chip(screen, 'Down').click();
  expect(given.studio.parts.arp.mode).toBe('down');
  await screen.rerender({ ...given, part: 'chords' });
  await chip(screen, 'Spread').click();
  expect(given.studio.parts.chords.voicing).toBe('spread');
});

test('the Sound list sits in each part and a choice reaches that part', async () => {
  const given = props('chords', ARP_ON);
  const screen = await render(PartSheet, given);

  await chip(screen, 'Sound: Test sound').click();
  await screen.getByRole('button', { name: /^Second test sound/ }).click();
  expect(given.studio.parts.chords.sound).toBe(TEST_SOUND_2.id);
  await screen.rerender({ ...given, part: 'arp' });
  await chip(screen, 'Sound: Second test sound').click();
  await screen.getByRole('button', { name: /^Test sound/ }).click();
  expect(given.studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(given.studio.parts.chords.sound).toBe(TEST_SOUND_2.id);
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
  'the $part sheet begins with its switch, then the purpose, then Sound',
  async ({ part, name }) => {
    const screen = await render(PartSheet, props(part, ARP_ON));
    const toggle = screen.getByRole('switch', { name, exact: true });

    await expect.element(toggle).toHaveAttribute('aria-checked', 'true');
    expectInOrder(
      screen.getByRole('group', { name: 'Parts' }).element(),
      toggle.element(),
      screen.getByText(PART_PURPOSES[part]).element(),
      screen.getByRole('button', { name: /^Sound:/ }).element(),
      screen.getByRole('group', { name: part === 'chords' ? 'Voicing' : 'Order' }).element(),
    );
  },
);

test.each(PART_CASES)('the $part switch reaches the studio', async ({ part, name }) => {
  const given = props(part, ARP_ON);
  const screen = await render(PartSheet, given);
  const toggle = screen.getByRole('switch', { name, exact: true });

  await toggle.click();
  expect(given.studio.partsOn[part]).toBe(false);
  await expect.element(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  expect(given.studio.partsOn[part]).toBe(true);
});

test.each(PART_CASES)(
  'off, the $part settings are disabled, Sound is not, and there are no steps or notes',
  async ({ part, name, setting }) => {
    const screen = await render(PartSheet, props(part, partsOff[part]));

    await expect
      .element(screen.getByRole('switch', { name, exact: true }))
      .toHaveAttribute('aria-checked', 'false');
    await expect.element(chip(screen, setting)).toBeDisabled();
    await expect.element(screen.getByRole('button', { name: /^Sound:/ })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Steps in one bar' }).elements()).toHaveLength(0);
    expect(notesRow(screen).elements()).toHaveLength(0);
  },
);

test('off, every control of the arpeggiator is disabled, those under More too', async () => {
  const given = props('arp', { arp: { ...DEFAULT_PARTS.arp, hits: 3 } });

  given.reveal.moreOpen.arp = true;

  const screen = await render(PartSheet, given);

  for (const name of ['Up', '1/16', 'Long']) {
    await expect.element(chip(screen, name)).toBeDisabled();
  }

  for (const name of ['More orders', 'Hits', 'Rotate']) {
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

  const screen = await render(PartSheet, props('arp'));

  expect(seenOpacity(chip(screen, '1/16').element())).toBe(0.5);
});

test('an open Sound list closes when the sheet switches parts', async () => {
  const given = props('chords', ARP_ON);
  const screen = await render(PartSheet, given);
  const load = { sound: TEST_SOUND_2.id, status: 'loading', fraction: 0.5 } as const;

  await chip(screen, 'Sound: Test sound').click();
  given.chooser.loads = { chords: load, arp: null, bass: null };
  await expect.element(screen.getByRole('progressbar')).toBeVisible();
  await screen.rerender({ ...given, part: 'arp' });

  await expect
    .element(chip(screen, 'Sound: Second test sound'))
    .toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('progressbar').elements()).toHaveLength(0);
  // Nothing of the first part's download is announced in the second.
  expect(screen.getByRole('status').element().textContent).toBe('');
});

const levelSlider = (screen: Screen) => screen.getByRole('slider', { name: 'Level' });

test.each(PART_CASES)('Level stands under the purpose in the $part sheet', async ({ part }) => {
  const screen = await render(PartSheet, props(part, ARP_ON));

  expectInOrder(
    screen.getByText(PART_PURPOSES[part]).element(),
    levelSlider(screen).element(),
    screen.getByRole('button', { name: /^Sound:/ }).element(),
  );
});

test.each(PART_CASES)(
  'the $part level stays in use while off and changes its own part',
  async ({ part }) => {
    const off = {
      chords: { ...DEFAULT_PARTS.chords, on: false },
      arp: DEFAULT_PARTS.arp,
    };
    const given = props(part, off);
    const screen = await render(PartSheet, given);

    await expect.element(levelSlider(screen)).toBeEnabled();
    await levelSlider(screen).fill('40');
    expect(given.studio.parts.levels).toEqual({ chords: 100, arp: 100, bass: 100, [part]: 40 });
  },
);
