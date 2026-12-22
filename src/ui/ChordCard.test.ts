import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { explainProgression, palette, resolveChord, whereNext } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import { soundId } from '$core/sound';
import { midi, noteName } from '$core/theory';
import type { VoicedNote } from '$core/voicing';
import ChordCard from './ChordCard.svelte';
import type { ChordTab } from './reveal.svelte';

type Props = ComponentProps<typeof ChordCard>;

const key = { tonic: noteName('C'), scale: 'major' } as const;
const ref = (degree: ChordRef['degree']): ChordRef => ({ degree, borrowed: false, seventh: false });
/** C, Am, F and G. */
const chords = ([1, 6, 4, 5] as const).map((degree) => resolveChord(key, ref(degree)));
const note = (name: string, pitch: number): VoicedNote => ({
  name: noteName(name),
  pitch: midi(pitch),
});
const voicings = [
  [note('A', 69), note('C', 72), note('E', 76)],
  [note('C', 72), note('E', 76), note('G', 67)],
];
const CAPTION = 'Am · vi to F · IV';
const HEAR = 'Hear the pair: Am · vi then F · IV';

/** The card of the chord at `index`, on the tab given. */
function props(index = 1, overrides: Partial<Props> = {}): Props {
  const chord = chords[index] ?? palette(key, 'triad').diatonic[0];

  if (chord === undefined) throw new Error('no chord');

  return {
    key,
    kind: 'triad',
    sound: soundId('piano'),
    chord,
    index,
    count: chords.length,
    next: whereNext(key, chord, 'triad'),
    builtVoicing: voicings[0] ?? [],
    explanation: explainProgression(key, chords),
    full: false,
    tab: 'next',
    ontab: vi.fn(),
    onadd: vi.fn(),
    onhear: vi.fn(() => voicings),
    onmove: vi.fn(),
    onremove: vi.fn(),
    ...overrides,
  };
}

const next = whereNext(key, resolveChord(key, ref(6)), 'triad');

type Screen = Awaited<ReturnType<typeof render>>;

const button = (screen: Screen, name: string) => screen.getByRole('button', { name, exact: true });

const tab = (screen: Screen, name: string) => screen.getByRole('tab', { name, exact: true });

test('the header names the chord, its function with its hint, and its bar', async () => {
  const screen = await render(ChordCard, props());
  const heading = screen.getByRole('heading').element();

  expect(heading.textContent.replace(/\s+/g, ' ').trim()).toBe(
    'Am · vi · Tonic. Tonic: home, stable and resolved.',
  );
  await expect.element(screen.getByText('Bar 2 of 4')).toBeVisible();
});

test('Where next is the tab shown, with each suggestion to hear and to add', async () => {
  const given = props();
  const screen = await render(ChordCard, given);

  await expect.element(tab(screen, 'Where next')).toHaveAttribute('aria-selected', 'true');
  await expect.element(tab(screen, "How it's built")).toHaveAttribute('aria-selected', 'false');

  for (const group of [/^Strong:/, /^Smooth:/, /^Twist:/]) {
    await expect.element(screen.getByText(group)).toBeVisible();
  }

  await expect.element(button(screen, HEAR)).toBeVisible();
  await button(screen, 'Add F · IV after Am · vi').click();
  expect(given.onadd).toHaveBeenCalledWith(chords[2]?.ref);
});

test('tapping a tab asks for it', async () => {
  const given = props();
  const screen = await render(ChordCard, given);

  await tab(screen, "Why it's here").click();
  expect(given.ontab).toHaveBeenCalledWith('why');
});

test.each([
  ['{ArrowRight}', 'next', 'built'],
  ['{ArrowLeft}', 'next', 'why'],
  ['{ArrowRight}', 'why', 'next'],
] satisfies [string, ChordTab, ChordTab][])(
  '%s on the %s tab goes to %s',
  async (arrow, from, to) => {
    const given = props(1, { tab: from });
    const screen = await render(ChordCard, given);

    (screen.getByRole('tab', { selected: true }).element() as HTMLElement).focus();
    await userEvent.keyboard('{Shift}');
    expect(given.ontab).not.toHaveBeenCalled();
    await userEvent.keyboard(arrow);
    expect(given.ontab).toHaveBeenCalledWith(to);
  },
);

test("How it's built shows the chord's intervals and its keyboard", async () => {
  const screen = await render(ChordCard, props(1, { tab: 'built' }));

  await expect
    .element(screen.getByText('Minor chord: a root, a minor third and a perfect fifth.'))
    .toBeVisible();
  await expect
    .element(screen.getByText('A: the root, the note the chord is named after.'))
    .toBeVisible();
  await expect.element(screen.getByRole('group', { name: 'Notes: A3, C4, E4' })).toBeVisible();
});

test("Why it's here names the move in and the move out", async () => {
  const screen = await render(ChordCard, props(2, { tab: 'why' }));

  await expect.element(screen.getByText(/^From Am · vi: /)).toBeVisible();
  await expect.element(screen.getByText(/^To G · V: /)).toBeVisible();
});

test("Why it's here for the last chord includes the cadence back to the first", async () => {
  const screen = await render(ChordCard, props(3, { tab: 'why' }));

  await expect
    .element(screen.getByText(/^Back to C · I: Perfect cadence: the strongest way home\./))
    .toBeVisible();
});

test("Why it's here says what it needs when there is only one chord", async () => {
  const alone = explainProgression(key, chords.slice(0, 1));
  const screen = await render(ChordCard, props(0, { tab: 'why', count: 1, explanation: alone }));

  await expect
    .element(screen.getByText('Add another chord to see how this one leads on.'))
    .toBeVisible();
});

test('the footer moves and removes the chord', async () => {
  const given = props();
  const screen = await render(ChordCard, given);

  await button(screen, 'Move Am · vi earlier').click();
  await button(screen, 'Move Am · vi later').click();
  await button(screen, 'Remove Am · vi, chord 2').click();
  expect(given.onmove).toHaveBeenNthCalledWith(1, 1, 0);
  expect(given.onmove).toHaveBeenNthCalledWith(2, 1, 2);
  expect(given.onremove).toHaveBeenCalledWith(1);
  await expect.element(button(screen, 'Move Am · vi earlier')).toHaveTextContent('◂ Move');
  await expect.element(button(screen, 'Move Am · vi later')).toHaveTextContent('Move ▸');
});

test.each([
  [0, 'Move C · I earlier', 'Move C · I later'],
  [3, 'Move G · V later', 'Move G · V earlier'],
])('the chord at %i cannot move past the end', async (index, stuck, free) => {
  const screen = await render(ChordCard, props(index));

  await expect.element(button(screen, stuck)).toBeDisabled();
  await expect.element(button(screen, free)).toBeEnabled();
});

test('a move button that the move disables hands its focus to the other', async () => {
  const given = props();
  const screen = await render(ChordCard, {
    ...given,
    onmove: (_from: number, to: number) => {
      void screen.rerender(props(to));
    },
  });

  await button(screen, 'Move Am · vi earlier').click();
  await expect.element(button(screen, 'Move C · I later')).toHaveFocus();
});

async function hearThePair(screen: Screen): Promise<void> {
  await button(screen, HEAR).click();
}

const changes: [string, Partial<Props>][] = [
  ['the key tonic', { key: { tonic: noteName('D'), scale: 'major' } }],
  ['the key scale', { key: { tonic: noteName('C'), scale: 'minor' } }],
  ['the chord kind', { kind: 'seventh' }],
  ['the sound', { sound: soundId('other') }],
  ['the chord', { chord: resolveChord(key, ref(4)), next }],
  ['its bar', { index: 0 }],
];

test.each(changes)('the heard pair clears when %s changes', async (_name, change) => {
  const screen = await render(ChordCard, props());

  await hearThePair(screen);
  await expect.element(screen.getByText(CAPTION)).toBeVisible();
  await screen.rerender(props(1, change));
  await expect.poll(() => screen.getByText(CAPTION).elements()).toHaveLength(0);
});

test('the cleared pair stays gone when the change is undone', async () => {
  const screen = await render(ChordCard, props());

  await hearThePair(screen);
  await screen.rerender(props(1, { sound: soundId('other') }));
  await expect.poll(() => screen.getByText(CAPTION).elements()).toHaveLength(0);
  await screen.rerender(props());
  await expect.poll(() => screen.getByText(CAPTION).elements()).toHaveLength(0);
});

test('the pair shows under the suggestion that was heard', async () => {
  const screen = await render(ChordCard, props());

  await hearThePair(screen);

  const item = button(screen, HEAR).element().closest('li');

  expect(item?.querySelector('.pair')?.textContent).toContain(CAPTION);
  expect(screen.container.querySelectorAll('.pair')).toHaveLength(1);
});

test('the heard pair stays while nothing it depends on changes, on any tab', async () => {
  const screen = await render(ChordCard, props());

  await hearThePair(screen);
  await screen.rerender(props(1, { full: true }));
  await expect.element(screen.getByText(CAPTION)).toBeVisible();
  await screen.rerender(props(1, { tab: 'built' }));
  await screen.rerender(props());
  await expect.element(screen.getByText(CAPTION)).toBeVisible();
});

test.each(['Alt', 'Control', 'Meta', 'Shift'])(
  'an arrow key with %s held leaves the tab alone, for the browser to use',
  async (modifier) => {
    const given = props();
    const screen = await render(ChordCard, given);
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowLeft',
      altKey: modifier === 'Alt',
      ctrlKey: modifier === 'Control',
      metaKey: modifier === 'Meta',
      shiftKey: modifier === 'Shift',
      bubbles: true,
      cancelable: true,
    });

    tab(screen, 'Where next').element().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(given.ontab).not.toHaveBeenCalled();
  },
);
