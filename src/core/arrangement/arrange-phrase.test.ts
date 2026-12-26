/** The arpeggio lasting more than one bar. */
import { describe, expect, it } from 'vitest';

import { ARP_BARS, DEFAULT_ARP, arpTones } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import type { Meter } from '$core/time';
import type { ScaleChord } from '$core/theory';
import { stepsPerBar } from '$core/time';

import { arrangedChords, degree, other, seventh } from './arrange-fixtures';
import type { Sequence } from '.';

const two: ArpSettings = { ...DEFAULT_ARP, bars: 2, lift: false };
const four: ArpSettings = { ...DEFAULT_ARP, bars: 4, lift: false };

/** The bars' arpeggio notes as tones of their own chords, counted from the lowest. */
function tonesOf(
  chords: readonly ScaleChord[],
  settings: ArpSettings,
  meter: Meter = '4/4',
): string[] {
  const sequence = arrangedChords(chords, { arp: settings, meter, chordsOff: true });
  const length = stepsPerBar(meter);

  return chords.map((chord, bar) => {
    const tones = arpTones(chord, settings.octaves, other.range).map((t) => t.pitch);

    return sequence.events
      .filter((e) => e.start >= bar * length && e.start < (bar + 1) * length)
      .map((e) => tones.indexOf(e.pitch))
      .join(' ');
  });
}

const eventsBefore = (sequence: Sequence, at: number) =>
  sequence.events.filter((e) => e.start < at);

describe('arrangeProgression with a longer arpeggio', () => {
  it('carries Up across the bar line and starts again after two bars', () => {
    const chords = [degree(1), degree(1), degree(1)];

    expect(tonesOf(chords, two)).toEqual(['0 1 2 0 1 2 0 1', '2 0 1 2 0 1 2 0', '0 1 2 0 1 2 0 1']);
  });

  it('keeps the count from a triad into a seventh chord', () => {
    expect(tonesOf([degree(1), seventh(5)], two, '3/4')).toEqual(['0 1 2 0 1 2', '2 3 0 1 2 3']);
  });

  it('cuts the last group short: bar 5 of 5 at four bars is bar 1 again', () => {
    const bars = tonesOf(
      [1, 1, 1, 1, 1].map(() => degree(1)),
      four,
    );

    expect(bars[4]).toBe(bars[0]);
    expect(bars[1]).not.toBe(bars[0]);
  });

  it('lifts a loop of five bars at four bars, the fifth starting again', () => {
    const chords = [1, 1, 1, 1, 1].map(() => degree(1));
    const sequence = arrangedChords(chords, { arp: { ...four, lift: true }, chordsOff: true });
    const bars = chords.map((_, bar) =>
      sequence.events.filter((e) => Math.floor(e.start / 16) === bar).map((e) => e.pitch),
    );
    const idea = [72, 76, 79, 72, 76, 79, 72, 76];
    const ending = [72, 76, 79, 72, 79, 84, 76, 79];
    const contrast = [79, 84, 88, 79, 76, 79, 72, 76];

    expect(bars).toEqual([idea, ending, contrast, ending, idea]);
  });

  it.each(['up', 'invent'] as const)(
    'keeps the first two bars of %s when the loop gets a third',
    (mode) => {
      const settings: ArpSettings = { ...four, mode };
      const short = arrangedChords([degree(1), degree(4)], { arp: settings });
      const long = arrangedChords([degree(1), degree(4), degree(5)], { arp: settings });

      expect(eventsBefore(long, short.length)).toEqual(short.events);
    },
  );

  it('plays Random the same at every length', () => {
    const chords = [degree(1), degree(4), degree(5), degree(1)];
    const played = ARP_BARS.map(
      (bars) => arrangedChords(chords, { arp: { ...DEFAULT_ARP, mode: 'random', bars } }).events,
    );

    expect(played[1]).toEqual(played[0]);
    expect(played[2]).toEqual(played[0]);
  });

  it('plays one note a bar for Invent with one hit at four bars', () => {
    const chords = [degree(1), degree(1), degree(1), degree(1)];
    const bars = tonesOf(chords, { ...four, mode: 'invent', hits: 1 });

    expect(bars.map((bar) => bar.split(' '))).toEqual(bars.map((bar) => [bar]));
    expect(bars[0]).toBe('0');
    expect(bars[1]).toBe('0');
    expect(bars[2]).toBe('2');
    expect(bars[3]).toBe('0');
  });
});
