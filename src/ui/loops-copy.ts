import type { Key } from '$core/harmony';
import { NO_SWING } from '$core/swing';
import { displayName } from '$core/theory';
import type { Settings } from '$state/settings';

import { swingName } from './swing-copy.js';

/** What the menu's entries and Your loops say, word for word from the spec's sections 4 to 6. */

export const SAVE_LOOP_LABEL = 'Save this loop';

export const YOUR_LOOPS = 'Your loops';

export const loopsEntry = (count: number): string => `${YOUR_LOOPS} · ${String(count)}`;

export const ADD_CHORD_FIRST = 'Add a chord first.';

export const OPEN_LABEL = 'Open';

export const OPEN_NOW_LABEL = 'Open now';

export const RENAME_LABEL = 'Rename';

export const DELETE_LABEL = 'Delete';

export const SAVE_NAME_LABEL = 'Save name';

export const CANCEL_LABEL = 'Cancel';

/** The name of the field that takes a loop's name's place. */
export const newNameFor = (name: string): string => `New name for ${name}`;

/** `A minor · 78 BPM · Swing 58% · 4/4`, without the swing when it is off. */
export function loopLine({ tempo, swing, meter }: Settings, key: Key): string {
  const late = swing === NO_SWING ? [] : [swingName(swing)];
  const name = `${displayName(key.tonic)} ${key.scale}`;

  return [name, `${String(tempo)} BPM`, ...late, meter].join(' · ');
}

export const NO_LOOPS = 'No loops yet. Save one to come back to it later.';

export const KEPT_HINT =
  'Kept in this browser, which may clear them if you stay away for a while. Keep a copy in a file.';

export const NO_ROOM =
  "Couldn't save. This browser has no room for it, or doesn't let pages keep anything.";

export const NOT_LOOPS = 'That file has no Astrochord loops.';

export const NEWER_FILE = 'That file is from a newer Astrochord. Reload the page and try again.';

export const NEWER_LIST =
  "Your loops can't be read by this version. Reload the page and try again.";

export const DAMAGED_LIST =
  "Your loops couldn't be read. Restore them from a backup if you have one.";

export const BACK_UP_LABEL = 'Back up to a file';

export const RESTORE_LABEL = 'Restore from a file';

export const NO_FILE = "Couldn't make the file. Try again.";

/** Said on the stage after a kept loop opens, before its Undo. */
export const openedLine = (name: string): string => `Opened "${name}".`;

export const savedAs = (name: string): string => `Saved as "${name}".`;

export const deletedLine = (name: string): string => `Deleted "${name}".`;

const loopCount = (count: number): string => `${String(count)} ${count === 1 ? 'loop' : 'loops'}`;

export const unreadableLine = (count: number): string =>
  `${loopCount(count)} can't be read by this version.`;

export function backedUp(loops: number, unreadable: number): string {
  const done = `Backed up ${loopCount(loops)}.`;

  if (unreadable === 0) return done;

  const left = unreadable === 1 ? 'is' : 'are';

  return `${done} ${String(unreadable)} can't be read by this version and ${left} not in the file.`;
}

export function restored(added: number, here: number, unreadable: number): string {
  const lines = [`Added ${loopCount(added)}.`];

  if (here > 0) lines.push(`${String(here)} ${here === 1 ? 'was' : 'were'} here already.`);

  if (unreadable > 0) lines.push(`${String(unreadable)} couldn't be read.`);

  return lines.join(' ');
}
