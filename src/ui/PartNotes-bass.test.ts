import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { displayName } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import type { BassPartSettings } from '$state/parts';
import { partProps } from './part-fixtures';
import PartNotes from './PartNotes.svelte';

const bassPart = (change: Partial<BassPartSettings> = {}) => ({
  bass: { ...DEFAULT_PARTS.bass, on: true, ...change },
});

type Screen = Awaited<ReturnType<typeof render>>;

const chip = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

test('a change and a roll in the bass body reach the studio', async () => {
  const given = partProps('bass', bassPart());
  const screen = await render(PartNotes, given);

  await chip(screen, 'Roll a new line').click();
  expect(given.studio.parts.bass.rhythm).not.toBe('beat');
  await chip(screen, 'Octaves').click();
  expect(given.studio.parts.bass.pattern).toBe('octaves');
});

test('the bass More opens and closes, and the visit remembers it apart from the arp', async () => {
  const given = partProps('bass', bassPart({ pattern: 'walking' }));
  const screen = await render(PartNotes, given);

  await chip(screen, 'More').click();
  expect(given.reveal.moreOpen).toEqual({ chords: false, arp: false, bass: true, drums: false });
  await screen.unmount();

  const again = await render(PartNotes, given);

  await expect.element(again.getByRole('textbox', { name: 'Seed' })).toBeVisible();
  await chip(again, 'More').click();
  expect(given.reveal.moreOpen.bass).toBe(false);
});

test('off, every setting of the bass is disabled, those under More too', async () => {
  const given = partProps('bass', bassPart({ pattern: 'walking', on: false }));

  given.reveal.moreOpen.bass = true;

  const screen = await render(PartNotes, given);

  for (const name of ['Root', 'Walking', 'Roll a new line']) {
    await expect.element(chip(screen, name)).toBeDisabled();
  }

  await expect.element(screen.getByRole('switch', { name: 'Outside notes' })).toBeDisabled();
  await expect.element(screen.getByRole('textbox', { name: 'Seed' })).toBeDisabled();
  await expect.element(screen.getByRole('switch', { name: 'Bass line' })).toBeEnabled();
});

test('changing the pattern keeps Rhythm and Outside notes, and the pressed button the focus', async () => {
  const given = partProps('bass', bassPart({ rhythm: 'offbeat', outsideNotes: false }));
  const screen = await render(PartNotes, given);
  const outside = () => screen.getByRole('switch', { name: 'Outside notes' });

  const press = async (name: string) => {
    await chip(screen, name).click();
    await expect.element(chip(screen, name)).toHaveAttribute('aria-pressed', 'true');
    expect(document.activeElement).toBe(chip(screen, name).element());
  };

  await press('Walking');
  await expect.element(outside()).toHaveAttribute('aria-checked', 'false');
  await press('Root');
  await expect.element(chip(screen, 'Offbeat')).toHaveAttribute('aria-pressed', 'true');
  await press('Walking');
  await expect.element(outside()).toHaveAttribute('aria-checked', 'false');
});

test('Notes to copy in the bass’s notes lists a walk as it is played', async () => {
  const given = partProps('bass', bassPart({ pattern: 'walking' }));
  const screen = await render(PartNotes, given);

  await chip(screen, 'Notes to copy').click();

  const played = given.studio.sequence.events
    .filter((e) => e.part === 'bass')
    .sort((a, b) => a.start - b.start);
  const listed = [...screen.container.querySelectorAll('.notes li')].flatMap((line) =>
    line.textContent.trim().replace(/^.*: /, '').split(' '),
  );

  // A walk already rising without repeats would read the same listed either way.
  expect(played.some((e, i) => e.pitch <= (played[i - 1]?.pitch ?? 0))).toBe(true);
  expect(listed).toEqual(played.map((e) => displayName(e.name)));
});
