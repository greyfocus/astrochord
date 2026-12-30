import { expect, test, vi } from 'vitest';
import type { Part } from '$core/arrangement';
import { level } from '$core/sound';
import { seconds } from '$core/time';
import { TEST_SOUND_2 } from '$playback/fake-engine';
import { START_DELAY } from '$playback/player';
import type { LoopContent } from '$state/records';
import { BAR, IN_BAR_2, playing, settle } from './app-fixtures';
import type { setup } from './app-fixtures';
import { deferLoadOf, stopped } from './conductor-fixtures';
import { AFTER_STEP, failLoadOf } from './conductor-idea-fixtures';
import type { Studio } from './studio.svelte.js';

const PARTS_HERE = ['chords', 'arp', 'bass'] as const satisfies readonly Part[];
/** The gains of the levels below, which the player squares. */
const OLD_GAINS = [1, 1, 1];
const NEW_GAINS = [0.04, 0.25, 0.64].map((gain): unknown => expect.closeTo(gain));
/** After the step where a loop opened in bar 2 takes over. */
const LATE = 60;

/** The loop on screen with other levels, and its chords in `sound` when given. */
function quieter(studio: Studio, sound = studio.parts.chords.sound): LoopContent {
  const { settings, progression, parts } = studio.session.saved;

  return {
    settings,
    progression,
    parts: {
      ...parts,
      chords: { ...parts.chords, sound },
      levels: { chords: level(20), arp: level(50), bass: level(80), drums: level(60) },
    },
  };
}

const gainsAt = (s: ReturnType<typeof setup>, time: number) =>
  PARTS_HERE.map((part) => s.engine.gainAt(part, seconds(time)));

/** C G playing, stopped in bar 2. */
async function inBarTwo() {
  const played = await playing();

  played.s.tickThrough(0, IN_BAR_2);
  played.s.at(IN_BAR_2);

  return played;
}

test('an opened loop brings its levels where it starts, and Undo does the same back', async () => {
  const { s, studio, conductor } = await inBarTwo();

  studio.openLoop('Mine', quieter(studio));
  conductor.loopReplaced();

  expect(gainsAt(s, IN_BAR_2)).toEqual(OLD_GAINS);
  expect(gainsAt(s, LATE)).toEqual(NEW_GAINS);

  s.tickThrough(IN_BAR_2, IN_BAR_2 + AFTER_STEP);
  studio.undo();
  conductor.loopReplaced();

  expect(gainsAt(s, IN_BAR_2 + AFTER_STEP)).toEqual(NEW_GAINS);
  expect(gainsAt(s, LATE)).toEqual(OLD_GAINS);
});

test('levels wait with a loop for its sound, and it takes over once', async () => {
  const { s, studio, conductor } = await inBarTwo();

  s.engine.unload(TEST_SOUND_2.id);

  const finish = deferLoadOf(s, TEST_SOUND_2.id);
  const replace = vi.spyOn(s.player, 'replace');

  studio.openLoop('Mine', quieter(studio, TEST_SOUND_2.id));
  conductor.loopReplaced();
  s.tickThrough(IN_BAR_2, START_DELAY + 2 * BAR);

  expect(gainsAt(s, LATE)).toEqual(OLD_GAINS);

  finish();
  await settle();

  expect(replace).toHaveBeenCalledOnce();
  expect(gainsAt(s, START_DELAY + 2 * BAR - AFTER_STEP)).toEqual(OLD_GAINS);
  expect(gainsAt(s, LATE)).toEqual(NEW_GAINS);
});

test('Stop between opening a loop and its first step leaves no level to change', async () => {
  const { s, studio, conductor } = await inBarTwo();

  studio.openLoop('Mine', quieter(studio));
  conductor.loopReplaced();
  conductor.toggle();

  expect(gainsAt(s, LATE)).toEqual(OLD_GAINS);
});

test.each(['arrives', 'fails'])(
  'Stop while an opened loop waits for a sound that %s changes no level until Play',
  async (end) => {
    const { s, studio, conductor } = await inBarTwo();

    s.engine.unload(TEST_SOUND_2.id);

    const finish: () => void | Promise<void> =
      end === 'arrives' ? deferLoadOf(s, TEST_SOUND_2.id) : failLoadOf(s, TEST_SOUND_2.id);
    const setGain = vi.spyOn(s.engine, 'setGain');

    studio.openLoop('Mine', quieter(studio, TEST_SOUND_2.id));
    conductor.loopReplaced();
    conductor.toggle();
    await finish();
    await settle();

    expect(setGain).not.toHaveBeenCalled();

    // The sound loads at once from here on.
    vi.restoreAllMocks();
    conductor.toggle();
    await settle();

    expect(gainsAt(s, LATE)).toEqual(NEW_GAINS);
  },
);

test('a load that fails under a playing loop changes no level until Play', async () => {
  const { s, studio, conductor } = await inBarTwo();
  const fail = failLoadOf(s, TEST_SOUND_2.id);
  const setGain = vi.spyOn(s.engine, 'setGain');

  studio.openLoop('Mine', quieter(studio, TEST_SOUND_2.id));
  conductor.loopReplaced();
  await fail();

  expect(conductor.playing).toBe(false);
  expect(setGain).not.toHaveBeenCalled();

  vi.restoreAllMocks();
  conductor.toggle();
  await settle();

  expect(gainsAt(s, LATE)).toEqual(NEW_GAINS);
});

test('a loop opened while stopped changes no level until Play', async () => {
  const { s, studio, conductor, link } = stopped();
  const setGain = vi.spyOn(s.engine, 'setGain');

  await link.get();
  studio.openLoop('Mine', quieter(studio));
  conductor.loopReplaced();
  await settle();

  expect(setGain).not.toHaveBeenCalled();

  conductor.toggle();
  await settle();

  expect(gainsAt(s, LATE)).toEqual(NEW_GAINS);
});
