import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP, arpeggiate } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { seededRandom } from '$core/random';
import type { ScaleChord } from '$core/theory';

import { arrangedChords, degree, other, seventh } from './arrange-fixtures';
import type { Sequence } from '.';

const invent: ArpSettings = { ...DEFAULT_ARP, mode: 'invent', rate: '1/16' };
const BAR = 16;
const BAR_3_4 = 12;
const SEED = 1;

function barPitches(sequence: Sequence, bar: number, length = BAR): number[] {
  return sequence.events
    .filter((e) => e.part === 'arp' && e.start >= bar * length && e.start < (bar + 1) * length)
    .map((e) => e.pitch);
}

function expectedBar(
  chord: ScaleChord,
  bar: number,
  options: { riffSeed?: number; meter?: '4/4' | '3/4'; settings?: ArpSettings } = {},
): number[] {
  return arpeggiate({
    chord,
    meter: options.meter ?? '4/4',
    settings: options.settings ?? invent,
    range: other.range,
    bar,
    random: seededRandom(SEED + bar),
    riffRandom: seededRandom(options.riffSeed ?? SEED),
  }).map((n) => n.note.pitch);
}

describe('arrangeProgression with Invent', () => {
  const dominantSeventh = seventh(5);
  const chords = [degree(1), dominantSeventh, degree(1)];
  const sequence = arrangedChords(chords, { arp: invent, seed: SEED });

  it('seeds the riff with the part seed alone, whatever the bar', () => {
    chords.forEach((chord, bar) => {
      expect(barPitches(sequence, bar)).toEqual(expectedBar(chord, bar));
    });
  });

  it('plays the same bar for the same chord, and the riff repeats within a bar', () => {
    expect(barPitches(sequence, 0)).toEqual(barPitches(sequence, 2));
    expect(barPitches(sequence, 0).slice(0, 8)).toEqual(barPitches(sequence, 0).slice(8, 16));
  });

  it('seeds the riff from the part seed: another seed plays another bar', () => {
    expect(expectedBar(dominantSeventh, 1, { riffSeed: SEED + 1 })).not.toEqual(
      barPitches(sequence, 1),
    );
  });

  it('plays the first positions of the riff in 3/4 at 1/4, equal in every bar', () => {
    const slow: ArpSettings = { ...invent, rate: '1/4' };
    const same = [degree(1), degree(1)];
    const threeFour = arrangedChords(same, { arp: slow, seed: SEED, meter: '3/4' });
    const bar = (n: number): number[] => barPitches(threeFour, n, BAR_3_4);
    const riffStart = expectedBar(degree(1), 0).slice(0, 3);

    expect(bar(0)).toEqual(bar(1));
    expect(bar(0)).toEqual(riffStart);
  });
});
