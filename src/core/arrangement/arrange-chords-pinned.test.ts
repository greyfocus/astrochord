/**
 * Pins the chord part's first six rhythms as they play, so that no later change to the rhythms
 * moves, adds or renames a note by accident. The lists are written out: a new rhythm does not
 * belong in what is pinned here.
 */
import { describe, expect, it } from 'vitest';

import type { PatternId } from '$core/rhythm';
import type { Meter } from '$core/time';
import type { VoicingStyle } from '$core/voicing';

import { arrangedChords, degree, seventh } from './arrange-fixtures';

const RHYTHMS: readonly PatternId[] = ['block', 'pulse', 'stabs', 'boom-chick', 'broken', 'ballad'];
const METERS: readonly Meter[] = ['4/4', '3/4', '6/8'];
const STYLES: readonly VoicingStyle[] = ['close', 'open', 'spread'];

/** A triad's bar, then a seventh chord's. */
const CHORDS = [degree(1), seventh(5)];

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function hash(text: string): string {
  let sum = FNV_OFFSET;

  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), FNV_PRIME);

  return (sum >>> 0).toString(16).padStart(8, '0');
}

function played(pattern: PatternId, meter: Meter, style: VoicingStyle): string {
  return arrangedChords(CHORDS, { pattern, meter, style, strum: 'off' })
    .events.map((e) => [e.start, e.pitch, e.length, e.velocity, e.name].join(' '))
    .join(',');
}

/** One rhythm in one meter, with a hash for each voicing style. */
function line(rhythm: PatternId, meter: Meter): string {
  const styles = STYLES.map((style) => `${style} ${hash(played(rhythm, meter, style))}`);

  return [`${rhythm} ${meter}`, ...styles].join(' | ');
}

describe('the first six chord rhythms', () => {
  it('play the pinned notes in every meter and voicing style', () => {
    const pinned = RHYTHMS.flatMap((rhythm) => METERS.map((meter) => line(rhythm, meter)));

    expect(pinned).toMatchInlineSnapshot(`
      [
        "block 4/4 | close 46ee527f | open 62ce2ff1 | spread 3edf07cc",
        "block 3/4 | close d719144b | open 180d948d | spread 2cc76c74",
        "block 6/8 | close d719144b | open 180d948d | spread 2cc76c74",
        "pulse 4/4 | close ec6db1a2 | open 96aa77bc | spread 3b696cb8",
        "pulse 3/4 | close f308430a | open c766b268 | spread e1960117",
        "pulse 6/8 | close 4821254c | open 8f93a50a | spread e76c02ad",
        "stabs 4/4 | close 00d8047f | open d42c061f | spread 2ee017b9",
        "stabs 3/4 | close 859e6ff6 | open 06bd690a | spread f05aee4d",
        "stabs 6/8 | close 61bb7a7e | open 22904df4 | spread 9595e1e9",
        "boom-chick 4/4 | close 6c5e091e | open 044692b4 | spread c4e3c8bd",
        "boom-chick 3/4 | close f18fbb59 | open e5b5e871 | spread faf9a994",
        "boom-chick 6/8 | close c065ef6f | open 29c363b9 | spread 4a3f9476",
        "broken 4/4 | close 1b7be5c5 | open 607a790a | spread 7aee2cbe",
        "broken 3/4 | close 46dd6343 | open 6f4a9486 | spread ef294017",
        "broken 6/8 | close 46dd6343 | open 6f4a9486 | spread ef294017",
        "ballad 4/4 | close b21e7688 | open a6084ae6 | spread a980f9f3",
        "ballad 3/4 | close ee0f06a9 | open 98cc5b3d | spread 475130c8",
        "ballad 6/8 | close 5f28c39f | open 87926353 | spread a080e12d",
      ]
    `);
  });
});
