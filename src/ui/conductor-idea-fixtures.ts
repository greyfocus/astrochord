import { vi } from 'vitest';
import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import type { SoundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { IN_BAR_2, playing, settle } from './app-fixtures';
import type { setup } from './app-fixtures';
import { deferLoadOf } from './conductor-fixtures';

/** Long enough after a tap for the next step to have started. */
export const AFTER_STEP = 0.3;

const SUBDOMINANT = 4;
const DOMINANT = 5;

/** F minor, IV I V, faster than the loop it replaces, on the chord part alone. */
export function idea(sound: SoundId = TEST_SOUND.id, tempo = bpm(140)): Idea {
  return {
    recipe: RECIPES[0] as Recipe,
    tonic: pitchClass(noteName('F')),
    scale: 'minor',
    meter: '4/4',
    tempo,
    chordKind: 'triad',
    progression: ([SUBDOMINANT, 1, DOMINANT] as const).map((degree) => ({
      degree,
      borrowed: false,
      seventh: false,
    })),
    chords: { pattern: 'ballad', voicing: 'close', voiceLeading: true, sound },
    arp: null,
    bass: null,
    drums: { beat: 'rock', seed: 1, bent: [], sound: null },
    swing: 50,
  };
}

/**
 * Unloads `ids` and makes loading one wait; the returned function fails every wait for a sound.
 */
export function failLoadsOf(
  s: ReturnType<typeof setup>,
  ids: readonly SoundId[],
): (id: SoundId) => Promise<void> {
  const real = s.engine.load.bind(s.engine);
  const failures = new Map<SoundId, (() => void)[]>(ids.map((id) => [id, []]));

  ids.forEach((id) => {
    s.engine.unload(id);
  });
  vi.spyOn(s.engine, 'load').mockImplementation((loading) => {
    const waits = failures.get(loading);

    if (waits === undefined) return real(loading);

    return new Promise((_, reject) => {
      waits.push(() => {
        reject(new Error('offline'));
      });
    });
  });

  return async (id) => {
    await settle();

    for (const fail of failures.get(id)?.splice(0) ?? []) fail();

    await settle();
  };
}

/** `failLoadsOf` for one sound. */
export function failLoadOf(s: ReturnType<typeof setup>, id: SoundId): () => Promise<void> {
  const fail = failLoadsOf(s, [id]);

  return () => fail(id);
}

/** C G playing, stopped in bar 2, with `TEST_SOUND_2` still to arrive. */
export async function waitingForSound() {
  const played = await playing();
  const { s } = played;

  s.tickThrough(0, IN_BAR_2);
  s.at(IN_BAR_2);
  s.engine.unload(TEST_SOUND_2.id);

  const finish = deferLoadOf(s, TEST_SOUND_2.id);
  const replace = vi.spyOn(s.player, 'replace');

  const arrive = async () => {
    finish();
    await settle();
  };

  return { ...played, replace, arrive };
}
