import { nameIn, readRecord } from '$state/records';
import type { LoopContent } from '$state/records';
import { isRecord, recordOf } from '$state/saved';
import type { Fields, KeyValueStore } from '$state/saved';

export interface KeptLoop {
  readonly id: string;
  readonly name: string;
  readonly savedAt: string;
  readonly content: LoopContent;
}

export const LOOPS_KEY = 'astrochord-loops';

/** The stored list and the backup file are alike, and both say what they are. */
const LIST_KIND = 'astrochord-loops';
const LIST_VERSION = 1;

/** The earliest time a date can hold, for a record that does not say when it was saved. */
const OLDEST_TIME = -8_640_000_000_000_000;

/** The records as stored, the last saved first; none unless ready. */
export interface LoopList {
  readonly status: 'ready' | 'newer' | 'damaged';
  readonly records: readonly unknown[];
}

type LoopReading =
  { readonly status: 'read'; readonly loop: KeptLoop } | { readonly status: 'newer' | 'damaged' };

const DAMAGED = { status: 'damaged', records: [] } as const;

/** Reads the text of a stored list or a backup file. */
export function listIn(text: string): LoopList {
  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    return DAMAGED;
  }

  if (!isRecord(json) || json.kind !== LIST_KIND) return DAMAGED;

  const { version, loops } = json;

  if (typeof version === 'number' && version > LIST_VERSION)
    return { status: 'newer', records: [] };

  if (version !== LIST_VERSION || !Array.isArray(loops)) return DAMAGED;

  return { status: 'ready', records: loops as unknown[] };
}

export function listText(records: readonly unknown[], indent?: number): string {
  return JSON.stringify({ kind: LIST_KIND, version: LIST_VERSION, loops: records }, null, indent);
}

export function loadList(store: KeyValueStore | null): LoopList {
  try {
    const text = store?.getItem(LOOPS_KEY) ?? null;

    return text === null ? { status: 'ready', records: [] } : listIn(text);
  } catch {
    return { status: 'ready', records: [] };
  }
}

export function recordFor({ id, name, savedAt, content }: KeptLoop): Fields {
  return { id, name, savedAt, ...recordOf(content) };
}

/** The identity of a record, whether or not the rest of it can be read. */
export function idOf(record: unknown): string | null {
  return isRecord(record) && typeof record.id === 'string' && record.id !== '' ? record.id : null;
}

function savedAtIn({ savedAt }: Fields): string | null {
  if (savedAt === undefined) return new Date(OLDEST_TIME).toISOString();

  // Only as this app writes it: the parser takes "1" and 31 February for dates.
  return typeof savedAt === 'string' && new Date(savedAt).toJSON() === savedAt ? savedAt : null;
}

export function readLoop(record: unknown): LoopReading {
  const reading = readRecord(record);

  if (reading.status !== 'read') return reading;

  const fields = record as Fields;
  const id = idOf(fields);
  const name = nameIn(fields);
  const savedAt = savedAtIn(fields);

  if (id === null || name === null || savedAt === null) return { status: 'damaged' };

  return { status: 'read', loop: { id, name, savedAt, content: reading.content } };
}

/** The record that `loopsIn` shows for the identity, as stored: the first that can be read. */
export function recordIn(records: readonly unknown[], id: string): unknown {
  return records.find((record) => idOf(record) === id && readLoop(record).status === 'read');
}

/** The loops this version can read, each identity once, and how many records it cannot. */
export function loopsIn(records: readonly unknown[]): {
  readonly loops: readonly KeptLoop[];
  readonly unreadable: number;
} {
  const loops = new Map<string, KeptLoop>();
  let unreadable = 0;

  for (const record of records) {
    const reading = readLoop(record);

    if (reading.status !== 'read') unreadable += 1;
    else if (!loops.has(reading.loop.id)) loops.set(reading.loop.id, reading.loop);
  }

  return { loops: [...loops.values()], unreadable };
}
