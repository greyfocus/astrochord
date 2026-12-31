/** A new idea in the saved state, in one transition with one undo point. */
import type { Idea } from '$core/ideas';
import { sameRefs } from '$core/harmony';
import { NO_SWING } from '$core/swing';
import { DEFAULT_PARTS, sameDrums, sameShapes } from '$state/parts';
import type { Parts } from '$state/parts';
import type { Settings } from '$state/settings';

import { differs, named } from './session';
import type { Session } from './session';

/** The idea's parts over the current ones. */
function partsOf(idea: Idea, current: Parts): Parts {
  const { arp, bass } = idea;
  const { shapes } = DEFAULT_PARTS;

  return {
    chords: { ...DEFAULT_PARTS.chords, ...idea.chords, on: true },
    // A part the idea leaves off is only switched off.
    arp: arp === null ? { ...current.arp, on: false } : { ...DEFAULT_PARTS.arp, ...arp, on: true },
    bass:
      bass === null ? { ...current.bass, on: false } : { ...DEFAULT_PARTS.bass, ...bass, on: true },
    drums: { ...DEFAULT_PARTS.drums, ...idea.drums, on: true },
    levels: current.levels,
    shapes: {
      chords: shapes.chords,
      arp: arp === null ? current.shapes.arp : shapes.arp,
      bass: bass === null ? current.shapes.bass : shapes.bass,
    },
  };
}

/**
 * Replaces the chords, the settings and the parts with the idea's, keeping the levels, the
 * shapes of the parts it leaves off and one undo point; the same session when they are all equal
 * already. `origin` names what the idea came from.
 */
export function applyIdea(session: Session, idea: Idea, origin: string): Session {
  const { saved } = session;
  const { tonic, scale, meter, tempo, chordKind, progression } = idea;
  const settings: Settings = { tonic, scale, meter, tempo, chordKind, swing: NO_SWING };
  const parts = partsOf(idea, saved.parts);
  const { chords, arp, bass, drums, shapes } = saved.parts;
  const same =
    sameRefs(progression, saved.progression) &&
    !differs(saved.settings, settings) &&
    !differs(chords, parts.chords) &&
    !differs(arp, parts.arp) &&
    !differs(bass, parts.bass) &&
    sameDrums(drums, parts.drums) &&
    sameShapes(shapes, parts.shapes);

  if (same) return named(session, origin);

  return {
    saved: { ...saved, progression: progression.map((ref) => ({ ...ref })), settings, parts },
    selected: null,
    undo: {
      progression: saved.progression,
      settings: saved.settings,
      parts: { chords, arp, bass, drums, shapes },
      origin: session.origin,
      opened: false,
    },
    origin,
  };
}
