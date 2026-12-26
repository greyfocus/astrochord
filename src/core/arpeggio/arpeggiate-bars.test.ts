import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { midi } from '$core/theory';
import type { MidiRange } from '$core/theory';

import { chordAt } from './arp-fixtures';
import { arpeggiate } from './arpeggiate';
import { toneIndex } from './modes';
import { inventPhrase } from './phrase';
import { inventRiff } from './riff';
import { arpTones } from './tones';
import { ARP_MODES, DEFAULT_ARP } from './types';
import type { ArpBars, ArpMode } from './types';

const range: MidiRange = { low: midi(48), high: midi(96) };
const chord = chordAt('C', 'triad', 1);
const tones = arpTones(chord, 1, range).map((t) => t.pitch);
const NOTES = 8;
const SEED = 5;

/** The tones of a bar of eighths, counted from the lowest. */
function played(mode: ArpMode, bars: ArpBars, bar: number): number[] {
  return arpeggiate({
    chord,
    meter: '4/4',
    settings: { ...DEFAULT_ARP, mode, bars, lift: false },
    range,
    bar,
    random: seededRandom(SEED),
    riffRandom: seededRandom(SEED),
  }).map((n) => tones.indexOf(n.note.pitch));
}

describe('arpeggiate over more than one bar', () => {
  it.each(ARP_MODES.filter((mode) => mode !== 'random'))('counts on in %s', (mode) => {
    const riff = inventPhrase(seededRandom(SEED), NOTES, 4);
    const sources = { random: seededRandom(SEED), riff };
    const all = Array.from({ length: NOTES * 4 }, (_, note) =>
      toneIndex(mode, tones.length, note, sources),
    );

    expect([0, 1, 2, 3].flatMap((bar) => played(mode, 4, bar))).toEqual(all);
  });

  it('starts again at each group of bars', () => {
    expect(played('up', 2, 2)).toEqual(played('up', 2, 0));
    expect(played('up', 2, 3)).toEqual(played('up', 2, 1));
  });

  it('plays one bar’s riff at length 1, whatever the bar', () => {
    const riff = inventRiff(seededRandom(SEED), NOTES);
    const bar = Array.from({ length: NOTES }, (_, note) =>
      toneIndex('invent', tones.length, note, { random: seededRandom(SEED), riff }),
    );

    expect(played('invent', 1, 3)).toEqual(bar);
  });
});
