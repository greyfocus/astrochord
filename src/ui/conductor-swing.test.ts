/** The player is told the swing its loop was made with, which decides where changes join (ADR 0039). */
import { expect, test, vi } from 'vitest';
import { FULL_SWING } from '$core/swing';
import { setSwing } from '$state/session';
import { playing } from './app-fixtures';

/** A playing loop whose studio has just been given a swing. */
async function swung() {
  const played = await playing();

  played.studio.session = setSwing(played.studio.session, FULL_SWING);

  return played;
}

test('Play gives the loop with its swing', async () => {
  const { s, conductor } = await swung();

  conductor.toggle();

  const play = vi.spyOn(s.player, 'play');

  conductor.toggle();
  await vi.waitFor(() => {
    expect(play).toHaveBeenCalledOnce();
  });
  expect(play.mock.lastCall?.[2]).toBe(FULL_SWING);
});

test('a loop swapped while it plays comes with its swing', async () => {
  const { s, conductor } = await swung();
  const setSequence = vi.spyOn(s.player, 'setSequence');

  conductor.arrangementChanged();
  await vi.waitFor(() => {
    expect(setSequence).toHaveBeenCalledOnce();
  });
  expect(setSequence.mock.lastCall?.[1].swing).toBe(FULL_SWING);
});

test('a new loop comes with its swing', async () => {
  const { s, conductor } = await swung();
  const replace = vi.spyOn(s.player, 'replace');

  conductor.loopReplaced();
  await vi.waitFor(() => {
    expect(replace).toHaveBeenCalledOnce();
  });
  expect(replace.mock.lastCall?.[2]).toBe(FULL_SWING);
});
