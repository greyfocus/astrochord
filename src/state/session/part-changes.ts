/** A change to one part's settings, each with the Undo point rule of every part change. */
import { sameDrums } from '$state/parts';
import type {
  ArpPartSettings,
  BassPartSettings,
  ChordPartSettings,
  DrumPartSettings,
} from '$state/parts';

import { changeParts, differs } from './session';
import type { Session } from './session';

export function setChordPart(session: Session, change: Partial<ChordPartSettings>): Session {
  const { chords } = session.saved.parts;

  return differs(chords, change)
    ? changeParts(session, { chords: { ...chords, ...change } })
    : session;
}

export function setArp(session: Session, change: Partial<ArpPartSettings>): Session {
  const { arp } = session.saved.parts;

  return differs(arp, change) ? changeParts(session, { arp: { ...arp, ...change } }) : session;
}

export function setBass(session: Session, change: Partial<BassPartSettings>): Session {
  const { bass } = session.saved.parts;

  return differs(bass, change) ? changeParts(session, { bass: { ...bass, ...change } }) : session;
}

/** Whether the change brings another beat: a name, or with Invent a seed. */
function bringsBeat(drums: DrumPartSettings, change: Partial<DrumPartSettings>): boolean {
  const beat = change.beat ?? drums.beat;

  if (beat !== drums.beat) return true;

  return beat === 'invent' && change.seed !== undefined && change.seed !== drums.seed;
}

/**
 * Another beat sets every drum back, unless the change brings bends of its own, so that a name
 * always starts as the beat it names.
 */
export function setDrums(session: Session, change: Partial<DrumPartSettings>): Session {
  const { drums } = session.saved.parts;
  const bends = bringsBeat(drums, change) && change.bent === undefined ? { bent: [] } : {};
  const next = { ...drums, ...change, ...bends };

  return sameDrums(drums, next) ? session : changeParts(session, { drums: next });
}
