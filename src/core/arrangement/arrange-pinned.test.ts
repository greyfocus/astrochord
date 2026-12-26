/**
 * Pins the arpeggio as it plays at one bar, so that no later change to time or to the orders
 * moves, adds or renames a note by accident. The lists are written out: a new mode or rate
 * does not belong in what is pinned here.
 */
import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpGate, ArpMode, ArpOctaves, ArpRate, ArpSettings } from '$core/arpeggio';
import type { Meter } from '$core/time';

import { arrangedChords, degree, seventh } from './arrange-fixtures';

const MODES: readonly ArpMode[] = [
  'up',
  'down',
  'up-down',
  'down-up',
  'up-down-ends',
  'converge',
  'diverge',
  'skip',
  'pairs',
  'stairs',
  'threes',
  'alberti',
  'pedal',
  'pinky',
  'random',
  'invent',
];
const RATES: readonly ArpRate[] = ['1/4', '1/8', '1/16'];
const METERS: readonly Meter[] = ['4/4', '3/4', '6/8'];
const GATES: readonly ArpGate[] = ['short', 'normal', 'long'];
const OCTAVES: readonly ArpOctaves[] = [1, 3];
const SEEDS = [1, 2, 3];
const SPREADS = [
  { hits: 'all', rotate: 0 },
  { hits: 5, rotate: 2 },
] as const;

/** A triad's bar, then a seventh chord's. */
const CHORDS = [degree(1), seventh(5)];

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function hash(text: string): string {
  let sum = FNV_OFFSET;

  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), FNV_PRIME);

  return (sum >>> 0).toString(16).padStart(8, '0');
}

function played(settings: ArpSettings, meter: Meter, seed: number): string {
  const sequence = arrangedChords(CHORDS, { arp: settings, meter, seed, chordsOff: true });

  return sequence.events
    .map((e) => [e.start, e.pitch, e.length, e.velocity, e.name].join(' '))
    .join(',');
}

/** Every meter, gate, range, spread and seed of one order at one rate. */
function allPlayed(mode: ArpMode, rate: ArpRate): string {
  const settings = GATES.flatMap((gate) =>
    OCTAVES.flatMap((octaves) =>
      SPREADS.map((spread) => ({ ...DEFAULT_ARP, ...spread, mode, rate, gate, octaves })),
    ),
  );

  return METERS.flatMap((meter) =>
    settings.flatMap((of) => SEEDS.map((seed) => played(of, meter, seed))),
  ).join(';');
}

describe('the arpeggio at one bar', () => {
  it('plays the pinned notes for every order and rate', () => {
    const pinned = MODES.map((mode) =>
      [mode, ...RATES.map((rate) => `${rate} ${hash(allPlayed(mode, rate))}`)].join(' | '),
    );

    expect(pinned).toMatchInlineSnapshot(`
      [
        "up | 1/4 4bf43cfe | 1/8 161a779e | 1/16 be85a8ce",
        "down | 1/4 bea07a9a | 1/8 8c026bb4 | 1/16 3b3daef0",
        "up-down | 1/4 8fa5240a | 1/8 cfa277c9 | 1/16 f783885f",
        "down-up | 1/4 ab2ef3d0 | 1/8 15fd9b60 | 1/16 d2138a8b",
        "up-down-ends | 1/4 2b807140 | 1/8 66444b22 | 1/16 181a953a",
        "converge | 1/4 b0ea64dc | 1/8 e700ce78 | 1/16 e869eb92",
        "diverge | 1/4 a7a24c1c | 1/8 a45bbad7 | 1/16 ef53337a",
        "skip | 1/4 c43eaaea | 1/8 b35877ea | 1/16 900aefb3",
        "pairs | 1/4 6dec183c | 1/8 c3a6ede4 | 1/16 5edb41cb",
        "stairs | 1/4 ba6d3488 | 1/8 92a54878 | 1/16 7602b580",
        "threes | 1/4 83420bea | 1/8 42694837 | 1/16 40a4c036",
        "alberti | 1/4 6bd99a16 | 1/8 bdfc75ed | 1/16 4bd8837b",
        "pedal | 1/4 811b77de | 1/8 795cb5dd | 1/16 a4c516fc",
        "pinky | 1/4 ad238f4a | 1/8 ef9b732f | 1/16 d56bdac9",
        "random | 1/4 79e36d52 | 1/8 3cc811a2 | 1/16 b1398abe",
        "invent | 1/4 068951d4 | 1/8 95930fb2 | 1/16 a91fa422",
      ]
    `);
  });
});
