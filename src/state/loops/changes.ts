import type { KeyValueStore } from '$state/saved';

import { idOf, listIn, listText, LOOPS_KEY, readLoop, recordFor } from './list';
import type { KeptLoop } from './list';

export type Change = (records: readonly unknown[]) => readonly unknown[];

/** Reads the list again, changes it and writes it. */
export function changeList(
  store: KeyValueStore | null,
  change: Change,
  now: Date,
): 'done' | 'no-room' | 'newer' {
  if (store === null) return 'no-room';

  try {
    const text = store.getItem(LOOPS_KEY);
    const list = text === null ? { status: 'ready', records: [] } : listIn(text);

    if (list.status === 'newer') return 'newer';

    const damaged = list.status === 'damaged' ? text : null;

    writeList(store, listText(change(list.records)), damaged, now);

    return 'done';
  } catch {
    return 'no-room';
  }
}

/**
 * Writes the list. A damaged one is set aside first, and that copy is taken out again when
 * the writing fails, so that nothing has changed.
 */
function writeList(store: KeyValueStore, list: string, damaged: string | null, now: Date): void {
  const aside = `${LOOPS_KEY}-damaged-${now.toISOString()}`;

  if (damaged !== null) store.setItem(aside, damaged);

  try {
    store.setItem(LOOPS_KEY, list);
  } catch (error) {
    if (damaged !== null) store.removeItem?.(aside);

    throw error;
  }
}

export function adding(loop: KeptLoop): Change {
  return (records) => [recordFor(loop), ...records];
}

/** A record read once, for changes that look at it more than once. */
export interface Entry {
  readonly record: unknown;
  readonly id: string | null;
  readonly status: 'read' | 'newer' | 'damaged';
  /** When it was saved; NaN, which is neither earlier nor later, when it cannot be read. */
  readonly time: number;
}

export function entryOf(record: unknown): Entry {
  const reading = readLoop(record);
  const time = reading.status === 'read' ? Date.parse(reading.loop.savedAt) : Number.NaN;

  return { record, id: idOf(record), status: reading.status, time };
}

/** A record that cannot be read is hidden, so no change to a loop touches it. */
function isLoop(entry: Entry, id: string | null): boolean {
  return entry.status === 'read' && entry.id === id;
}

/** Acts on every readable record with the identity, so that no second copy comes to light. */
export function renaming(id: string, name: string): Change {
  return (records) =>
    records.map((record) =>
      isLoop(entryOf(record), id) ? { ...(record as object), name } : record,
    );
}

export function deleting(id: string): Change {
  return (records) => records.filter((record) => !isLoop(entryOf(record), id));
}

/** Before the first readable record saved earlier, else at the end. */
export function inPlace(entries: readonly Entry[], entry: Entry): readonly Entry[] {
  const earlier = entries.findIndex((other) => other.time < entry.time);
  const place = earlier < 0 ? entries.length : earlier;

  return [...entries.slice(0, place), entry, ...entries.slice(place)];
}

export function puttingBack(record: unknown): Change {
  return (records) => {
    const entry = entryOf(record);
    const entries = records.map(entryOf);

    if (entries.some((other) => isLoop(other, entry.id))) return records;

    return inPlace(entries, entry).map((placed) => placed.record);
  };
}
