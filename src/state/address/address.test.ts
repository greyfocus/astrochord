import { describe, expect, it } from 'vitest';

import { level, soundId } from '$core/sound';
import { bpm } from '$core/time';
import { noteName, pitchClass } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import type { LoopContent } from '$state/records';
import { recordOf } from '$state/saved';
import { DEFAULT_SETTINGS } from '$state/settings';

import { addressOf, readAddress } from './index';

const CONTENT: LoopContent = {
  settings: {
    ...DEFAULT_SETTINGS,
    tonic: pitchClass(noteName('Db')),
    tempo: bpm(77),
    meter: '3/4',
  },
  progression: Array.from({ length: 16 }, (_, i) => ({
    degree: i % 2 === 0 ? 2 : 5,
    borrowed: false,
    seventh: true,
  })),
  parts: {
    ...DEFAULT_PARTS,
    arp: { ...DEFAULT_PARTS.arp, on: true, rate: '1/16T', sound: soundId('pluck'), seed: 123 },
    levels: { ...DEFAULT_PARTS.levels, bass: level(0) },
  },
};

const NAME = 'Été 🎹 <b>&"loop"</b>';
const LONGEST_ADDRESS = 3_000;

/** An address whose JSON is this. */
const carrying = (json: unknown) =>
  addressOfText(typeof json === 'string' ? json : JSON.stringify(json));

function addressOfText(text: string): string {
  const bytes = new TextEncoder().encode(text);

  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

const damaged = { status: 'damaged' };

describe('the swing in an address', () => {
  it('is Off for a page from before it', () => {
    const { swing, ...old } = recordOf(CONTENT);

    expect(swing).toBe(50);
    expect(readAddress(carrying(old))).toMatchObject({ content: { settings: { swing: 50 } } });
  });

  it('makes the loop unreadable when it is not known', () => {
    expect(readAddress(carrying({ ...recordOf(CONTENT), swing: 55 }))).toEqual(damaged);
  });
});

describe('addressOf and readAddress', () => {
  const address = addressOf(NAME, CONTENT);

  it('go there and back, with and without the #', () => {
    const read = { status: 'read', name: NAME, content: CONTENT };

    expect(readAddress(address)).toEqual(read);
    expect(readAddress(`#${address}`)).toEqual(read);
  });

  it('writes only base64url, under 3,000 characters', () => {
    expect(address).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(address.length).toBeLessThan(LONGEST_ADDRESS);
  });

  it('carries the record with its name, and no date or identity', () => {
    const bytes = Uint8Array.from(atob(address.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    );

    expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual(
      JSON.parse(JSON.stringify({ name: NAME, ...recordOf(CONTENT) })),
    );
  });

  it.each([
    ['cut short by one', address.slice(0, -1)],
    ['cut short by half', address.slice(0, address.length / 2)],
    ['with a character base64url lacks', `${address.slice(0, 10)}!${address.slice(11)}`],
    ['with standard base64 in it', `${address.slice(0, 10)}+${address.slice(11)}`],
    ['empty', ''],
    ['only a #', '#'],
    ['not JSON', carrying('nonsense')],
    ['not a record', carrying(3)],
    ['not UTF-8', btoa('\xff\xfe').replaceAll('=', '')],
    ['with a blank name', carrying({ ...recordOf(CONTENT), name: ' ' })],
    ['with a scale there is not', carrying({ ...recordOf(CONTENT), scale: 'sad' })],
    ['with no chords', carrying({ ...recordOf(CONTENT), progression: [] })],
  ])('is damaged when %s', (_, hash) => {
    expect(readAddress(hash)).toEqual(damaged);
  });

  it('is from a newer version', () => {
    expect(readAddress(carrying({ ...recordOf(CONTENT), version: 2 }))).toEqual({
      status: 'newer',
    });
  });

  it('names a record without a name Loop', () => {
    expect(readAddress(carrying(recordOf(CONTENT)))).toMatchObject({ name: 'Loop' });
  });
});
