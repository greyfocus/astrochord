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
import { Conductor } from './conductor.svelte.js';
import PartSheet from './PartSheet.svelte';
import { Reveal } from './reveal.svelte.js';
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

const chip = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

const notesRow = (screen: Screen) => screen.getByRole('button', { name: 'Notes to copy' });

const listed = (screen: Screen) =>
  [...screen.container.querySelectorAll('.notes li')].map((li) => li.textContent.trim());

test('the row of parts marks this one and asks for another', async () => {
  const given = props('chords');
  const screen = await render(PartSheet, given);
  const row = screen.getByRole('group', { name: 'Parts' });

  await expect
    .element(row.getByRole('button', { name: 'Chords' }))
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

test('an arpeggiator that is off has no steps or notes to show', async () => {
  const screen = await render(PartSheet, props('arp'));

  await expect
    .element(screen.getByRole('switch', { name: 'Arpeggiator' }))
    .toHaveAttribute('aria-checked', 'false');
  expect(screen.getByRole('heading', { name: 'Steps in one bar' }).elements()).toHaveLength(0);
  expect(notesRow(screen).elements()).toHaveLength(0);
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

test('a replaced sound is said at the top of the sheet', async () => {
  const replaced = { chords: { ...DEFAULT_PARTS.chords, sound: 'harpsichord' } } as const;
  const screen = await render(PartSheet, props('chords', replaced as Partial<Parts>));

  await expect.element(screen.getByText('Test sound is playing instead.')).toBeVisible();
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

test('the Sound control of an arpeggiator that is off stays in use', async () => {
  const screen = await render(PartSheet, props('arp'));

  await expect.element(chip(screen, 'Sound: Second test sound')).toBeEnabled();
});
