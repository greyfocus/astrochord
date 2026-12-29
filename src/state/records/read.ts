import { PLAIN_NAME } from '$core/names';
import { isRecord, parseState, SAVE_VERSION } from '$state/saved';
import type { Fields, SavedState } from '$state/saved';

import { agrees } from './content';
import type { LoopContent } from './content';

export type Reading =
  | { readonly status: 'read'; readonly content: LoopContent }
  | { readonly status: 'newer' | 'damaged' };

/** The name in a record: `Loop` when missing, null when it is not a string or is blank. */
export function nameIn(record: Fields): string | null {
  const { name = PLAIN_NAME } = record;

  return typeof name === 'string' && name.trim() !== '' ? name : null;
}

/**
 * Whether the parser took the record as it stands, so it needs no second, strict parser.
 * A level may fall back, since it changes no note. The chords must be a list with one at
 * least, since a missing field would otherwise pass as its default.
 */
function isAsKept({ settings, progression, parts }: SavedState, record: Fields): boolean {
  const chords = record.progression;
  const strict = Object.entries(parts).filter(([name]) => name !== 'levels');

  return (
    Array.isArray(chords) &&
    chords.length > 0 &&
    agrees({ ...settings, progression, parts: Object.fromEntries(strict) }, record)
  );
}

/** Guesses nothing (ADR 0034). */
export function readRecord(json: unknown): Reading {
  if (!isRecord(json)) return { status: 'damaged' };

  if (typeof json.version === 'number' && json.version > SAVE_VERSION) return { status: 'newer' };

  const parsed = parseState(json);

  if (!isAsKept(parsed, json)) return { status: 'damaged' };

  const { settings, progression, parts } = parsed;

  return { status: 'read', content: { settings, progression, parts } };
}
