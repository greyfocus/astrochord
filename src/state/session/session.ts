import type { Part } from '$core/arrangement';
import { normaliseRef, sameRefs } from '$core/harmony';
import type { ChordRef } from '$core/harmony';
import { sameShape } from '$core/sound';
import type { Level, Shape } from '$core/sound';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import { DEFAULT_PARTS, sameShapes } from '$state/parts';
import type { ArpPartSettings, BassPartSettings, ChordPartSettings, Parts } from '$state/parts';
import {
  addChord,
  barAfterMove,
  barAfterRemoval,
  insertChord,
  isIndex,
  moveChord,
  removeChord,
} from '$state/progression';
import type { Progression } from '$state/progression';
import type { SavedState } from '$state/saved';
import type { Settings } from '$state/settings';

import { pointAfter } from './undo';
import type { UndoPoint } from './undo';

/** The saved state, which chord (if any) is selected, and the one level of undo (not saved). */
export interface Session {
  readonly saved: SavedState;
  readonly selected: number | null;
  readonly undo: UndoPoint | null;
  /** The name of what the loop started from in this visit; null when nothing names it. */
  readonly origin: string | null;
}

export function sessionFrom(saved: SavedState): Session {
  return { saved, selected: null, undo: null, origin: null };
}

/** The session with that origin; the same session when it has it already. */
export function named(session: Session, origin: string | null): Session {
  return session.origin === origin ? session : { ...session, origin };
}

export function differs<T extends object>(current: T, change: Partial<T>): boolean {
  const keys = Object.keys(change) as (keyof T)[];

  return keys.some((key) => current[key] !== change[key]);
}

function withSettings(session: Session, change: Partial<Settings>): Session {
  if (!differs(session.saved.settings, change)) return session;

  return {
    ...session,
    saved: { ...session.saved, settings: { ...session.saved.settings, ...change } },
    undo: pointAfter(session.undo, 'settings', change),
  };
}

/** A change to a part; `change` names the parts it changes. */
function changeParts(session: Session, change: Partial<Parts>): Session {
  const { saved } = session;

  return {
    ...session,
    saved: { ...saved, parts: { ...saved.parts, ...change } },
    undo: pointAfter(session.undo, 'parts', change),
  };
}

function withProgression(
  session: Session,
  progression: Progression,
  selected: number | null,
): Session {
  return { ...session, saved: { ...session.saved, progression }, selected, undo: null };
}

export function setTonic(session: Session, tonic: PitchClass): Session {
  const next = withSettings(session, { tonic });

  return next === session ? session : { ...next, undo: null };
}

/** Keeps each chord's degree and reads it in the new scale. */
export function setScale(session: Session, scale: ScaleName): Session {
  if (scale === session.saved.settings.scale) return session;

  const next = withSettings(session, { scale });
  const progression = session.saved.progression.map((ref) => normaliseRef(scale, ref));

  return withProgression(next, progression, session.selected);
}

export function setMeter(session: Session, meter: Meter): Session {
  return withSettings(session, { meter });
}

export function setTempo(session: Session, tempo: Bpm): Session {
  return withSettings(session, { tempo });
}

export function setChordKind(session: Session, chordKind: ChordKind): Session {
  return withSettings(session, { chordKind });
}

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

export function setLevel(session: Session, part: Part, level: Level): Session {
  const { levels } = session.saved.parts;

  return levels[part] === level
    ? session
    : changeParts(session, { levels: { ...levels, [part]: level } });
}

export function setShape(session: Session, part: Part, shape: Shape): Session {
  const { shapes } = session.saved.parts;

  return sameShape(shapes[part], shape)
    ? session
    : changeParts(session, { shapes: { ...shapes, [part]: shape } });
}

export function setKeyboardOpen(session: Session, keyboardOpen: boolean): Session {
  return differs(session.saved, { keyboardOpen })
    ? { ...session, saved: { ...session.saved, keyboardOpen } }
    : session;
}

export function add(session: Session, ref: ChordRef): Session {
  const progression = addChord(session.saved.progression, ref);

  return progression === session.saved.progression
    ? session
    : withProgression(session, progression, session.selected);
}

/** Inserts a chord at an index; the selection, when there is one, moves to the new chord. */
export function insert(session: Session, index: number, ref: ChordRef): Session {
  const progression = insertChord(session.saved.progression, index, ref);

  if (progression === session.saved.progression) return session;

  const { selected } = session;

  return withProgression(session, progression, selected === null ? null : index);
}

export function remove(session: Session, index: number): Session {
  const progression = removeChord(session.saved.progression, index);

  if (progression === session.saved.progression) return session;

  const { selected } = session;

  return withProgression(
    session,
    progression,
    selected === null ? null : barAfterRemoval(selected, index),
  );
}

export function move(session: Session, from: number, to: number): Session {
  const progression = moveChord(session.saved.progression, from, to);

  if (progression === session.saved.progression) return session;

  const { selected } = session;

  return withProgression(
    session,
    progression,
    selected === null ? null : barAfterMove(selected, from, to),
  );
}

function undoPoint(session: Session): UndoPoint {
  return {
    progression: session.saved.progression,
    settings: { scale: session.saved.settings.scale },
    parts: {},
    origin: session.origin,
    opened: false,
  };
}

/**
 * Replaces the progression (and the scale, when given), keeping one undo point; `to` is null
 * after Roll chords. The chords are copied: the row tells a replacement from an added chord by
 * which objects it keeps, and a preset's chords would be the ones it put there before.
 */
export function replaceProgression(
  session: Session,
  progression: Progression,
  to: { readonly scale: ScaleName; readonly origin: string } | null,
): Session {
  const { settings } = session.saved;
  const scale = to?.scale ?? settings.scale;
  const origin = to?.origin ?? null;

  if (scale === settings.scale && sameRefs(progression, session.saved.progression))
    return named(session, origin);

  return {
    saved: {
      ...session.saved,
      progression: progression.map((ref) => ({ ...ref })),
      settings: { ...settings, scale },
    },
    selected: null,
    undo: undoPoint(session),
    origin,
  };
}

export function clear(session: Session): Session {
  if (session.saved.progression.length === 0 && session.selected === null)
    return named(session, null);

  return { ...withProgression(session, [], null), undo: undoPoint(session), origin: null };
}

/** Clears the progression and resets the parts, keeping the settings and one undo point. */
export function startAgain(session: Session): Session {
  const { progression, parts } = session.saved;
  const partsChanged =
    differs(parts.chords, DEFAULT_PARTS.chords) ||
    differs(parts.arp, DEFAULT_PARTS.arp) ||
    differs(parts.bass, DEFAULT_PARTS.bass) ||
    differs(parts.levels, DEFAULT_PARTS.levels) ||
    !sameShapes(parts.shapes, DEFAULT_PARTS.shapes);

  if (progression.length === 0 && !partsChanged) return named(session, null);

  return {
    saved: { ...session.saved, progression: [], parts: DEFAULT_PARTS },
    selected: null,
    undo: { ...undoPoint(session), parts },
    origin: null,
  };
}

/**
 * Brings back what the last replacement took away, with no chord selected, as replacing left
 * it; the same session without a point.
 */
export function undo(session: Session): Session {
  const point = session.undo;

  if (point === null) return session;

  const { settings, parts } = session.saved;

  return {
    saved: {
      ...session.saved,
      progression: point.progression,
      settings: { ...settings, ...point.settings },
      parts: { ...parts, ...point.parts },
    },
    selected: null,
    undo: null,
    origin: point.origin,
  };
}

export function select(session: Session, selected: number | null): Session {
  if (selected === session.selected) return session;

  if (selected !== null && !isIndex(session.saved.progression, selected)) return session;

  return { ...session, selected };
}
