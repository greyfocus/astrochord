/** The one level of undo: what a point holds, and what takes it away. */
import type { Parts } from '$state/parts';
import type { Progression } from '$state/progression';
import type { Settings } from '$state/settings';

/** What one Undo puts back; what it does not hold stays as it is. */
export interface UndoPoint {
  readonly progression: Progression;
  readonly settings: Partial<Settings>;
  readonly parts: Partial<Parts>;
  readonly origin: string | null;
  /** Whether opening a saved loop made it: opening another then leaves it. */
  readonly opened: boolean;
}

/** Whether it puts back a part's settings, so that a download must not land on them. */
export function holdsParts(point: UndoPoint): boolean {
  return Object.keys(point.parts).length > 0;
}

/** Whether it puts back a whole idea: the player then starts it anew. */
export function holdsLoop(point: UndoPoint): boolean {
  return point.settings.tempo !== undefined;
}

/**
 * The point left after a change to the settings or parts: none when it holds one of the changed
 * ones, so Undo cannot throw the change away.
 */
export function pointAfter(
  point: UndoPoint | null,
  held: 'settings' | 'parts',
  change: Partial<Settings> | Partial<Parts>,
): UndoPoint | null {
  if (point === null) return null;

  return Object.keys(change).some((key) => key in point[held]) ? null : point;
}
