import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { bassLine, BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { BassSettings } from '$core/bass';
import { noteName, pitchName } from '$core/theory';
import { duration, position, stepsPerBar } from '$core/time';

import { arranged, bassSound, degree } from './arrange-fixtures';
import type { NoteEvent, Sequence } from '.';

const DEGREES = [1, 6, 4, 5] as const;
const WALKING: BassSettings = { ...DEFAULT_BASS, pattern: 'walking' };
const ARP = { arp: DEFAULT_ARP };

const bassOf = (sequence: Sequence) => sequence.events.filter((e) => e.part === 'bass');
const restOf = (sequence: Sequence) => sequence.events.filter((e) => e.part !== 'bass');

/** What the bass events should be: `bassLine`'s notes, each bar after the one before. */
function expected(settings: BassSettings): readonly NoteEvent[] {
  const bars = bassLine({
    key: { tonic: noteName('C'), scale: 'major' },
    chords: DEGREES.map(degree),
    meter: '4/4',
    settings,
    range: bassSound.range,
    seed: BASS_SEED,
  });

  return bars.flatMap((notes, bar) =>
    notes.map((bass): NoteEvent => ({
      start: position(bar * stepsPerBar('4/4') + bass.step),
      length: duration(bass.length),
      pitch: bass.note.pitch,
      name: pitchName(bass.note.name, bass.note.pitch),
      velocity: bass.velocity,
      articulation: 'sustain',
      sound: bassSound.id,
      part: 'bass',
    })),
  );
}

describe('the bass part of an arrangement', () => {
  it.each([DEFAULT_BASS, WALKING])('plays the bass line, pattern $pattern', (bass) => {
    expect(bassOf(arranged(DEGREES, { ...ARP, bass }))).toEqual(expected(bass));
  });

  it('leaves every other event as it is without a bass', () => {
    const without = arranged(DEGREES, ARP);
    const sequence = arranged(DEGREES, { ...ARP, bass: WALKING });

    expect(restOf(sequence)).toEqual(without.events);
    expect(sequence.length).toBe(without.length);
  });

  it('sorts after the arpeggiator within a step', () => {
    const first = arranged(DEGREES, { ...ARP, bass: DEFAULT_BASS }).events.filter(
      (e) => e.start === 0,
    );

    expect(first.map((e) => e.part)).toEqual(['chords', 'chords', 'chords', 'arp', 'bass']);
  });

  it.each([
    ['the chord part off', { chordsOff: true }],
    ['another voicing', { style: 'spread' }],
    ['another chord pattern', { pattern: 'pulse' }],
  ] as const)('is the same with %s', (_case, options) => {
    const sequence = arranged(DEGREES, { ...options, bass: WALKING });

    expect(bassOf(sequence)).toEqual(expected(WALKING));
  });
});
