import { entryOf, inPlace } from './changes';
import type { Entry } from './changes';
import { listIn, listText, readLoop } from './list';

/** Spaces of indent, so that the file can be looked into. */
const INDENT = 2;

export function mergeLists(
  records: readonly unknown[],
  file: readonly unknown[],
): {
  readonly records: readonly unknown[];
  readonly added: number;
  readonly here: number;
  readonly unreadable: number;
} {
  let merged: readonly Entry[] = records.map(entryOf);
  let added = 0;
  let here = 0;
  let unreadable = 0;

  for (const entry of file.map(entryOf)) {
    if (entry.status !== 'read') {
      unreadable += 1;
      continue;
    }

    const same = merged.filter((other) => other.id === entry.id);

    // One that is readable, or that a newer version wrote, stays as it is.
    if (same.some((other) => other.status !== 'damaged')) {
      here += 1;
      continue;
    }

    merged =
      same.length === 0
        ? inPlace(merged, entry)
        : merged.map((other) => (other === same[0] ? entry : other));
    added += 1;
  }

  return { records: merged.map(({ record }) => record), added, here, unreadable };
}

/** Indented JSON of the records that can be read, as stored. */
export function backupText(records: readonly unknown[]): string {
  return listText(
    records.filter((record) => readLoop(record).status === 'read'),
    INDENT,
  );
}

export function readBackup(
  text: string,
):
  | { readonly status: 'read'; readonly records: readonly unknown[] }
  | { readonly status: 'newer' | 'not-loops' } {
  const { status, records } = listIn(text);

  if (status === 'ready') return { status: 'read', records };

  return { status: status === 'newer' ? 'newer' : 'not-loops' };
}
