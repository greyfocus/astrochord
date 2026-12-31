import { expect, test, vi } from 'vitest';
import { NO_SWING } from '$core/swing';
import type { Actions } from './actions.js';
import { START_DELAY } from '$playback/player';
import { Reveal } from './reveal.svelte.js';
import { BAR, IN_BAR_2, minorRiff, playing } from './app-fixtures';
import type { Studio } from './studio.svelte.js';
import { controls } from './conductor-fixtures';

/** Long enough after the swap for the next step to have joined. */
const AFTER_SWAP = 0.3;
/** The A♭ of the minor riff's second chord, in C minor. */
const A_FLAT_3 = 68;
const OCTAVE = 12;

const pitchesOfBar = (studio: Studio, bar: number): number[] =>
  (studio.voicings[bar] ?? []).map((n) => n.pitch).sort((a, b) => a - b);

/** Plays C G into bar 2 (index 1) and stops the clock within it. */
async function playingInBar2() {
  const { s, studio, link, conductor } = await playing();

  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);

  const reveal = new Reveal();

  // In its style a preset starts the loop over, at another tempo.
  reveal.presetStyled = false;

  return {
    s,
    studio,
    actions: controls(link, studio, conductor, reveal).actions,
    conductor,
  };
}

type InBar2 = Awaited<ReturnType<typeof playingInBar2>>;

/** Replaces the progression at `now`, within bar 2, and checks the swap. */
function checkSwap({ s, studio, conductor, actions }: InBar2, now: number, replace: () => void) {
  const position = s.player.currentPosition();
  const setSequence = vi.spyOn(s.player, 'setSequence');

  replace();
  expect(setSequence).toHaveBeenLastCalledWith(studio.sequence, {
    off: new Set(),
    swing: NO_SWING,
  });
  expect(s.player.currentPosition()).toBeCloseTo(position ?? -1);

  const later = now + AFTER_SWAP;

  expect(later).toBeLessThan(START_DELAY + 2 * BAR);
  s.tickThrough(now, later);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
  expect(conductor.playing).toBe(true);
  expect(s.sounding(later)).toEqual(pitchesOfBar(studio, 1));

  return { s, studio, actions, later };
}

/** Plays C G into bar 2 (index 1), replaces the progression and checks the swap. */
async function replaceInBar2(replace: (actions: Actions) => void) {
  const played = await playingInBar2();

  return checkSwap(played, IN_BAR_2, () => {
    replace(played.actions);
  });
}

test('loading a preset while bar 2 plays swaps the loop in place', async () => {
  const { studio } = await replaceInBar2((actions) => {
    actions.loadPreset(minorRiff());
  });

  expect(studio.settings.scale).toBe('minor');
});

test('rolling a progression while bar 2 plays swaps the loop in place', async () => {
  const { studio } = await replaceInBar2((actions) => {
    actions.rollProgression();
  });

  expect(studio.progression).toHaveLength(4);
});

test('undoing while bar 2 plays a preset swaps the loop back in place, with no note of the preset left', async () => {
  const played = await playingInBar2();
  const { s, studio, actions } = played;
  const intoPreset = IN_BAR_2 + AFTER_SWAP / 2;

  actions.loadPreset(minorRiff());
  s.tickThrough(IN_BAR_2, intoPreset);
  s.at(intoPreset);
  expect(s.sounding(intoPreset)).toContain(A_FLAT_3);

  const { later } = checkSwap(played, intoPreset, () => {
    actions.undo();
  });

  expect(studio.progression.map((ref) => ref.degree)).toEqual([1, 5]);
  expect(s.sounding(later).filter((pitch) => pitch % OCTAVE === A_FLAT_3 % OCTAVE)).toEqual([]);
});

test('rolling the parts while playing swaps the loop', async () => {
  const { s, studio, link, conductor } = await playing();
  const actions = controls(link, studio, conductor, new Reveal()).actions;
  const setSequence = vi.spyOn(s.player, 'setSequence');

  actions.rollChordPart();
  expect(setSequence).toHaveBeenLastCalledWith(studio.sequence, {
    off: new Set(),
    swing: NO_SWING,
  });
  actions.changeArp({ on: true, mode: 'random' });
  actions.rollArpSeed();
  await vi.waitFor(() => {
    expect(setSequence).toHaveBeenLastCalledWith(studio.sequence, {
      off: new Set(),
      swing: NO_SWING,
    });
  });
  expect(conductor.playing).toBe(true);
});
