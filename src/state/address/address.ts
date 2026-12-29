/** A loop in the address of the page to print: after the `#`, its record as base64url (ADR 0033). */
import { nameIn, readRecord } from '$state/records';
import type { LoopContent, Reading } from '$state/records';
import { isRecord, recordOf } from '$state/saved';

type AddressReading =
  | { readonly status: 'read'; readonly name: string; readonly content: LoopContent }
  | Exclude<Reading, { status: 'read' }>;

const DAMAGED = { status: 'damaged' } as const;

/** Without the padding, which only base64 needs. */
const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** What follows the `#`: the record with its name, as JSON in base64url. */
export function addressOf(name: string, content: LoopContent): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ name, ...recordOf(content) }));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Throws unless the text is base64url of UTF-8 JSON. */
function jsonOf(text: string): unknown {
  if (!BASE64URL.test(text)) throw new Error('not base64url');

  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

/** Takes the text with or without its `#`. */
export function readAddress(hash: string): AddressReading {
  let json: unknown;

  try {
    json = jsonOf(hash.replace(/^#/, ''));
  } catch {
    return DAMAGED;
  }

  const reading = readRecord(json);

  if (reading.status !== 'read' || !isRecord(json))
    return reading.status === 'newer' ? reading : DAMAGED;

  const name = nameIn(json);

  return name === null ? DAMAGED : { status: 'read', name, content: reading.content };
}
