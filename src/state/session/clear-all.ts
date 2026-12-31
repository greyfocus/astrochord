/** Beginning again: the loop of a first visit in place of this one, with one undo point. */
import { sameContent } from '$state/records';
import type { LoopContent } from '$state/records';
import { DEFAULT_STATE } from '$state/saved';

import { named } from './session';
import type { Session } from './session';

/** The loop of a first visit: no chords, every setting at its default and only the chord part on. */
const FIRST_LOOP: LoopContent = {
  settings: DEFAULT_STATE.settings,
  progression: DEFAULT_STATE.progression,
  parts: DEFAULT_STATE.parts,
};

/**
 * Whether the loop is that of a first visit, so that there is nothing to clear. Sounds are
 * compared as they are saved, so a default (null) and the sound it stands for count as different.
 */
export function isClear(loop: LoopContent): boolean {
  return sameContent(FIRST_LOOP, loop);
}

/** Clears the chords and resets every setting and part; what is not of the loop stays. */
export function clearAll(session: Session): Session {
  const { saved } = session;

  if (isClear(saved)) return named(session, null);

  return {
    saved: { ...saved, ...FIRST_LOOP },
    selected: null,
    undo: {
      progression: saved.progression,
      settings: saved.settings,
      parts: saved.parts,
      origin: session.origin,
      opened: false,
    },
    origin: null,
  };
}
