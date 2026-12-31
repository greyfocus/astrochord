import { describe, expect, it } from 'vitest';

import { seededRandom } from '$core/random';
import { midi } from '$core/theory';
import type { MidiRange } from '$core/theory';
import { METERS, STEPS_PER_QUARTER, beatLength, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { chordAt } from './arp-fixtures';
import { arpeggiate } from './arpeggiate';
import { arpCells, arpRates, arpSteps, fittedRate, inTriplets } from './rates';
import { ARP_RATES, DEFAULT_ARP } from './types';
import type { ArpRate, ArpSettings } from './types';

const range: MidiRange = { low: midi(48), high: midi(96) };

function play(settings: Partial<ArpSettings>, meter: Meter) {
  return arpeggiate({
    chord: chordAt('C', 'triad', 1),
    meter,
    settings: { ...DEFAULT_ARP, ...settings },
    range,
    bar: 0,
    random: seededRandom(5),
    riffRandom: seededRandom(5),
  });
}

/** The spec's table: notes per quarter note and per bar in 4/4, 3/4 and 6/8. */
const TABLE: Record<ArpRate, { perQuarter: number; bar: Partial<Record<Meter, number>> }> = {
  '1/4': { perQuarter: 1, bar: { '4/4': 4, '3/4': 3, '6/8': 3 } },
  '1/8': { perQuarter: 2, bar: { '4/4': 8, '3/4': 6, '6/8': 6 } },
  '1/8T': { perQuarter: 3, bar: { '4/4': 12, '3/4': 9 } },
  '1/16': { perQuarter: 4, bar: { '4/4': 16, '3/4': 12, '6/8': 12 } },
  '1/16T': { perQuarter: 6, bar: { '4/4': 24, '3/4': 18 } },
  '1/32': { perQuarter: 8, bar: { '4/4': 32, '3/4': 24, '6/8': 24 } },
};

const offered = METERS.flatMap((meter) => arpRates(meter).map((rate) => ({ meter, rate })));

describe('arpRates', () => {
  it('lists every rate in menu order, without the triplets in 6/8', () => {
    expect(arpRates('4/4')).toEqual(['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32']);
    expect(arpRates('3/4')).toEqual(arpRates('4/4'));
    expect(arpRates('6/8')).toEqual(['1/4', '1/8', '1/16', '1/32']);
    expect(ARP_RATES).toEqual(arpRates('4/4'));
  });
});

describe('fittedRate', () => {
  it('plays a triplet rate as its straight one in 6/8 alone', () => {
    expect(ARP_RATES.map((rate) => fittedRate(rate, '6/8'))).toEqual([
      '1/4',
      '1/8',
      '1/8',
      '1/16',
      '1/16',
      '1/32',
    ]);
    expect(ARP_RATES.map((rate) => fittedRate(rate, '3/4'))).toEqual(ARP_RATES);
  });
});

describe('the notes of a bar', () => {
  it.each(offered)('has the table’s number at $rate in $meter', ({ meter, rate }) => {
    const notes = TABLE[rate].bar[meter];

    expect(arpSteps(meter, rate)).toBe(notes);
    expect(play({ rate }, meter)).toHaveLength(notes ?? 0);
  });

  it.each(offered)(
    'starts each inside the bar, in order, at $rate in $meter',
    ({ meter, rate }) => {
      const starts: number[] = play({ rate }, meter).map((note) => note.start);
      const { perQuarter } = TABLE[rate];

      expect(starts).toEqual(starts.map((_, slot) => (slot * STEPS_PER_QUARTER) / perQuarter));
      expect(starts.every((at, i) => i === 0 || at > (starts[i - 1] as number))).toBe(true);
      expect(starts.at(-1)).toBeLessThan(stepsPerBar(meter));
    },
  );

  it.each(offered)('accents the beats alone at $rate in $meter', ({ meter, rate }) => {
    const notes = play({ rate }, meter);
    const accented = notes.filter((note) => note.velocity > 0.75).map((note) => note.start);
    const beats = notes.map((note) => note.start).filter((at) => at % beatLength(meter) === 0);

    expect(accented).toEqual(beats);
    // A note starts on every beat at these rates, but in 6/8 at 1/4, which misses the second.
    expect(beats).toHaveLength(
      meter === '6/8' && rate === '1/4' ? 1 : stepsPerBar(meter) / beatLength(meter),
    );
  });

  it('gives a note its share of the time between notes', () => {
    expect(play({ rate: '1/8T', gate: 'long' }, '4/4')[0]?.length).toBe(STEPS_PER_QUARTER / 3);
    expect(play({ rate: '1/32', gate: 'short' }, '4/4')[0]?.length).toBe(0.125);
  });

  it('plays every note at 1/4 when Hits and Rotate are those of 1/32', () => {
    const most = { hits: 31, rotate: 31 } as const;

    expect(play({ ...most, rate: '1/4' }, '4/4')).toEqual(play({ rate: '1/4' }, '4/4'));
    // At 1/32 one slot is silent: rotated by 31, the first.
    expect(play({ ...most, rate: '1/32' }, '4/4').map((note) => note.start / 0.5)).toEqual(
      Array.from({ length: 32 }, (_, slot) => slot).filter((slot) => slot !== 0),
    );
  });

  it.each([
    ['1/8T', '1/8'],
    ['1/16T', '1/16'],
  ] as const)('plays %s as %s in 6/8, Hits and Rotate fitted to it', (triplet, straight) => {
    const thinned = { hits: 7, rotate: 5 } as const;

    expect(play({ ...thinned, rate: triplet }, '6/8')).toEqual(
      play({ ...thinned, rate: straight }, '6/8'),
    );
  });
});

describe('arpCells', () => {
  it.each<[Meter, number[]]>([
    ['4/4', [16, 16, 12, 16, 24, 32]],
    ['3/4', [12, 12, 9, 12, 18, 24]],
    ['6/8', [12, 12, 12, 12, 12, 24]],
  ])('is the slots of triplets and 1/32 in %s, else its sixteenths', (meter, cells) => {
    expect(ARP_RATES.map((rate) => arpCells(meter, rate))).toEqual(cells);
  });
});

describe('inTriplets', () => {
  it.each(['4/4', '3/4'] as const)('is true for the triplet rates alone in %s', (meter) => {
    expect(ARP_RATES.filter((rate) => inTriplets(rate, meter))).toEqual(['1/8T', '1/16T']);
  });

  it('is false for every rate in 6/8, which plays the straight ones', () => {
    expect(ARP_RATES.filter((rate) => inTriplets(rate, '6/8'))).toEqual([]);
  });
});
