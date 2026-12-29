/** Opening a kept loop: every setting, chord and part at once, with one undo point. */
import { sameContent } from '$state/records';
import type { LoopContent } from '$state/records';

import { named } from './session';
import type { Session } from './session';

/**
 * Replaces the settings, the chords and all of the parts, levels included, with the loop's. A
 * point that opening made stays, so one Undo goes back past every loop tried since. Only the
 * origin changes when the loop is what is there already. Sounds are compared as they are saved,
 * so a default (null) and the sound it stands for count as different.
 */
export function openLoop(session: Session, name: string, content: LoopContent): Session {
  const { saved, undo } = session;

  if (sameContent(content, saved)) return named(session, name);

  const { settings, progression, parts } = content;

  return {
    saved: { ...saved, settings, progression: progression.map((ref) => ({ ...ref })), parts },
    selected: null,
    undo: undo?.opened
      ? undo
      : {
          progression: saved.progression,
          settings: saved.settings,
          parts: saved.parts,
          origin: session.origin,
          opened: true,
        },
    origin: name,
  };
}
