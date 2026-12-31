/** Which drums the conductor tells the player are switched off, and what that silences (ADR 0038). */
import { expect, test, vi } from 'vitest';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, secondsPerStep } from '$core/time';
import { START_DELAY } from '$playback/player';
import type { Actions } from './actions.js';
import { IN_BAR_2, playing, settle } from './app-fixtures';
import { controls } from './conductor-fixtures';
import { Reveal } from './reveal.svelte.js';

const STEP = secondsPerStep(DEFAULT_TEMPO);
/** The first step of the playing loop that starts after `time`. */
const stepAfter = (time: number) => START_DELAY + Math.ceil((time - START_DELAY) / STEP) * STEP;

/** Where the drums that began before `time` come to their end. */
const endsOfDrums = ({ engine }: Awaited<ReturnType<typeof playing>>['s'], time: number) =>
  engine.struck.filter((n) => n.channel === 'drums' && n.time < time).map((n) => n.end);

test('drums on when Play is tapped, then off, are passed to the player as switched off', async () => {
  const { s, studio, conductor } = await playing();

  conductor.toggle();
  studio.setDrums({ on: true });
  conductor.toggle();
  await vi.waitFor(() => {
    expect(s.player.isPlaying()).toBe(true);
  });

  const setSequence = vi.spyOn(s.player, 'setSequence');

  studio.setDrums({ on: false });
  conductor.partsChanged();

  expect(setSequence.mock.lastCall?.[1].off).toEqual(new Set(['drums']));
});

/** A loop with the drums on, the clock stopped in bar 2, while hits ring. */
async function drumsRinging() {
  const played = await playing();

  played.studio.setDrums({ on: true });
  played.conductor.partsChanged();
  await settle();
  played.s.tickThrough(0, IN_BAR_2);
  played.s.at(IN_BAR_2);

  return played;
}

test('a chord edit while the drums play cuts no hit that rings', async () => {
  const { s, studio, conductor } = await drumsRinging();

  const before = endsOfDrums(s, IN_BAR_2);

  expect(Math.max(...before)).toBeGreaterThan(IN_BAR_2);
  studio.remove(0);
  conductor.arrangementChanged();

  expect(endsOfDrums(s, IN_BAR_2)).toEqual(before);
});

test('an edit before a drumless loop takes over leaves the old hits ringing until it does', async () => {
  const { s, studio, conductor } = await drumsRinging();
  const before = endsOfDrums(s, IN_BAR_2);
  const takesOverAt = stepAfter(IN_BAR_2);

  expect(Math.max(...before)).toBeGreaterThan(takesOverAt);
  studio.setDrums({ on: false });
  conductor.loopReplaced();
  studio.remove(0);
  conductor.arrangementChanged();

  // Each hit rings until it dies away, or until the new loop starts.
  const ends = endsOfDrums(s, IN_BAR_2);

  expect(ends).toHaveLength(before.length);
  ends.forEach((end, index) => {
    expect(end).toBeCloseTo(Math.min(before[index] ?? 0, takesOverAt));
  });
});

test.each([
  [
    'a change of the drums',
    (actions: Actions) => {
      actions.changeDrums({ beat: 'funk' });
    },
  ],
  [
    'a rolled beat',
    (actions: Actions) => {
      actions.rollBeat();
    },
  ],
  [
    'an invented beat',
    (actions: Actions) => {
      actions.inventBeat();
    },
  ],
] as const)('the player hears %s while it plays', async (_what, change) => {
  const { s, studio, link, conductor } = await playing();
  const { actions } = controls(link, studio, conductor, new Reveal());

  actions.changeDrums({ on: true, beat: 'invent' });
  await settle();

  const setSequence = vi.spyOn(s.player, 'setSequence');
  const before = studio.sequence;

  change(actions);

  expect(studio.sequence).not.toEqual(before);
  await vi.waitFor(() => {
    expect(setSequence).toHaveBeenLastCalledWith(studio.sequence, {
      off: new Set(),
      swing: NO_SWING,
    });
  });
});
