import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { DEFAULT_TEMPO, secondsPerStep } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import { SAVE_VERSION } from '$state/saved';
import { chip, memoryStore, openLane, renderApp, setup } from './app-fixtures';
import type { Screen } from './app-fixtures';

const STEP = secondsPerStep(DEFAULT_TEMPO);
const LOOP_STEPS = 48;
const BAR_STEPS = 16;
const HALF = 0.5;
const EPSILON = 1e-6;
const DECIMALS = 3;
const SEMITONES = 12;
const OCTAVE_OFFSET = 2;
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const refs = [1, 4, 5].map((degree) => ({ degree, borrowed: false, seventh: false }));

afterEach(async () => {
  await page.viewport(414, 896);
});

function record(arpSound: string, voicing = 'spread') {
  return {
    version: SAVE_VERSION,
    tonic: 0,
    scale: 'major',
    meter: '4/4',
    tempo: 96,
    chordKind: 'triad',
    progression: refs,
    parts: {
      chords: { voicing, voiceLeading: true, pattern: 'boom-chick', sound: 'test' },
      arp: { on: true, mode: 'up', rate: '1/8', octaves: 2, gate: 'normal', sound: arpSound },
    },
  };
}

/** Plays one loop and lists each note as pitch, step and length in steps. */
/** The wide layout, where the notes and the keyboard show beside a part's sheet. */
const wide = () => page.viewport(1280, 800);

async function engineNotes(s: ReturnType<typeof setup>, screen: Screen): Promise<string[]> {
  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  s.tickThrough(0, START_DELAY + LOOP_STEPS * STEP + 0.5);

  return s.engine.played
    .filter((n) => n.time < START_DELAY + LOOP_STEPS * STEP - EPSILON)
    .map((n) => triple(n.pitch, (n.time - START_DELAY) / STEP, n.duration / STEP))
    .sort();
}

function triple(pitch: number, at: number, length: number): string {
  return `${String(pitch)}@${at.toFixed(DECIMALS)}+${length.toFixed(DECIMALS)}`;
}

function rolled(screen: Screen): string[] {
  return [...screen.container.querySelectorAll('rect[data-part]')]
    .map((r) => {
      const at = (name: string) => Number(r.getAttribute(name));

      return triple(at('data-pitch'), at('x'), at('data-length'));
    })
    .sort();
}

function pitchOf(name: string): number {
  const match = /^([A-G])(\d)$/.exec(name);

  if (match === null) throw new Error(`Not a natural note: ${name}`);

  const [, letter = '', octave = ''] = match;

  return (LETTERS[letter] ?? 0) + (Number(octave) + OCTAVE_OFFSET) * SEMITONES;
}

test('the piano roll shows exactly the notes the engine gets, in two sounds', async () => {
  const s = setup();
  const screen = await renderApp({
    connectAudio: s.connectAudio,
    store: memoryStore(record(TEST_SOUND_2.id)),
  });
  const played = await engineNotes(s, screen);

  expect(played.length).toBeGreaterThan(0);
  expect(rolled(screen)).toEqual(played);
});

/** The total length of the engine's notes, to show the damper rule shortened some. */
function totalLength(played: readonly string[]): number {
  return played.reduce((sum, t) => sum + Number(t.split('+')[1]), 0);
}

test('the piano roll still equals the engine when both parts share a sound and the damper fires', async () => {
  const shared = setup();
  const sharedScreen = await renderApp({
    connectAudio: shared.connectAudio,
    store: memoryStore(record(TEST_SOUND.id, 'open')),
  });
  const sharedPlayed = await engineNotes(shared, sharedScreen);

  expect(rolled(sharedScreen)).toEqual(sharedPlayed);
  await sharedScreen.unmount();

  const apart = setup();
  const apartScreen = await renderApp({
    connectAudio: apart.connectAudio,
    store: memoryStore(record(TEST_SOUND_2.id, 'open')),
  });
  const apartPlayed = await engineNotes(apart, apartScreen);

  expect(totalLength(sharedPlayed)).toBeLessThan(totalLength(apartPlayed));
});

test('each chord’s line lists the pitches the chord part plays in its bar', async () => {
  await wide();

  const s = setup();
  const screen = await renderApp({
    connectAudio: s.connectAudio,
    store: memoryStore(record(TEST_SOUND_2.id)),
  });

  await engineNotes(s, screen);

  const lines = [...screen.container.querySelectorAll('.notes li')];
  const listed = lines.map((li) =>
    (li.textContent.split(':')[1] ?? '')
      .trim()
      .split(' ')
      .map(pitchOf)
      .sort((a, b) => a - b),
  );
  const played = lines.map((_, bar) => barPitches(s, TEST_SOUND.id, bar));

  expect(lines).toHaveLength(refs.length);
  expect(listed).toEqual(played);
});

/** The distinct pitches the engine got in one bar of the loop for one sound. */
function barPitches(s: ReturnType<typeof setup>, sound: string, bar: number): number[] {
  const from = START_DELAY + bar * BAR_STEPS * STEP - EPSILON;
  const to = from + BAR_STEPS * STEP;

  return [
    ...new Set(
      s.engine.played
        .filter((n) => n.sound === sound && n.time >= from && n.time < to)
        .map((n) => n.pitch),
    ),
  ].sort((a, b) => a - b);
}

/** Each step where the engine starts notes in one bar for one sound, with the notes started. */
function startPitches(s: ReturnType<typeof setup>, sound: string, bar: number): string[] {
  const from = START_DELAY + bar * BAR_STEPS * STEP - EPSILON;
  const to = from + BAR_STEPS * STEP;
  const starts = s.engine.played.filter((n) => n.sound === sound && n.time >= from && n.time < to);
  const steps = [...new Set(starts.map((n) => stepIn(n.time, bar)))].sort((a, b) => a - b);

  return steps.map((step) => {
    const pitches = starts.filter((n) => stepIn(n.time, bar) === step).map((n) => n.pitch);

    return `${String(step)}:${[...new Set(pitches)].sort((a, b) => a - b).join(' ')}`;
  });
}

function stepIn(time: number, bar: number): number {
  return Math.round((time - START_DELAY) / STEP) - bar * BAR_STEPS;
}

/** The start squares of one grid as step and the pitches their labels name. */
function gridStarts(screen: Screen, caption: string): string[] {
  const figure = [...screen.container.querySelectorAll('figure')].find((f) =>
    f.querySelector('figcaption')?.textContent.startsWith(caption),
  );
  const cells = [...(figure?.querySelectorAll('.cell') ?? [])];

  return cells.flatMap((c, step) =>
    c.getAttribute('data-kind') === 'start'
      ? [
          `${String(step)}:${c.textContent
            .trim()
            .split(' ')
            .map(pitchOf)
            .sort((a, b) => a - b)
            .join(' ')}`,
        ]
      : [],
  );
}

test.each([
  ['chords', 'Chord part', TEST_SOUND.id],
  ['arp', 'Arpeggiator', TEST_SOUND_2.id],
] as const)(
  'the %s grid’s start squares name the notes the engine starts on those steps, in every bar',
  async (part, caption, sound) => {
    const s = setup();
    const screen = await renderApp({
      connectAudio: s.connectAudio,
      store: memoryStore(record(TEST_SOUND_2.id)),
    });

    await openLane(screen, part);
    await chip(screen, 'Play').click();
    await expect.element(chip(screen, 'Stop')).toBeVisible();
    let from = 0;

    for (const bar of [0, 1]) {
      const time = START_DELAY + (bar * BAR_STEPS + BAR_STEPS - HALF) * STEP;

      s.tickThrough(from, time);
      from = time;
      await expect
        .element(screen.getByText(`${caption}, bar ${String(bar + 1)} of 3`))
        .toBeVisible();

      expect(gridStarts(screen, caption)).toEqual(startPitches(s, sound, bar));
      expect(startPitches(s, sound, bar).length).toBeGreaterThan(0);
    }
  },
);

function litPitches(screen: Screen): number[] {
  return [...screen.container.querySelectorAll('[data-pitch][data-lit]')].map((k) =>
    Number(k.getAttribute('data-pitch')),
  );
}

test('the keyboard lights exactly the notes the engine is sounding', async () => {
  await wide();

  const s = setup();
  const screen = await renderApp({
    connectAudio: s.connectAudio,
    store: memoryStore(record(TEST_SOUND_2.id)),
  });
  const STEPS_SAMPLED = [0, 3, 7, 18, 30, 41];

  await screen.getByRole('button', { name: 'Play' }).click();
  await expect.element(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  let from = 0;
  let heard = 0;

  for (const at of STEPS_SAMPLED) {
    const time = START_DELAY + (at + HALF) * STEP;

    s.tickThrough(from, time);
    from = time;
    const sounding = [...new Set(s.sounding(time))];

    heard += sounding.length;
    await expect.poll(() => litPitches(screen)).toEqual(sounding);
  }

  expect(heard).toBeGreaterThan(STEPS_SAMPLED.length);
});

/** The keys outlined while stopped: the notes of one bar's chord. */
const outlined = (screen: Screen) =>
  [...screen.container.querySelectorAll('[data-pitch][data-outline]')].map((key) =>
    Number(key.getAttribute('data-pitch')),
  );

test('with a chord chosen and the music stopped, the keyboard outlines that chord', async () => {
  await wide();

  const screen = await renderApp({
    connectAudio: setup().connectAudio,
    store: memoryStore(record(TEST_SOUND_2.id)),
  });
  const notes = () => screen.container.querySelectorAll('.notes li');
  const listed = (bar: number) =>
    (notes()[bar]?.textContent.split(':')[1] ?? '').trim().split(' ').map(pitchOf);

  await expect.poll(() => outlined(screen)).toEqual(listed(0));
  await chip(screen, 'F · IV, chord 2').click();
  await expect.poll(() => outlined(screen)).toEqual(listed(1));
});

test('an empty progression has lanes to fill and no keyboard or notes', async () => {
  for (const width of [414, 1280]) {
    await page.viewport(width, 800);

    const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });

    await expect.element(screen.getByText('Add chords to hear them here.')).toBeVisible();
    await expect.element(screen.getByText('Off · tap to add an arpeggio')).toBeVisible();
    expect(screen.container.querySelectorAll('rect')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Keyboard', exact: true }).elements()).toHaveLength(
      0,
    );
    expect(screen.getByRole('heading', { name: 'Keyboard' }).elements()).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Notes to copy' }).elements()).toHaveLength(0);
    await screen.unmount();
  }
});
