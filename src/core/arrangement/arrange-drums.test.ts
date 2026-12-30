import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { DEFAULT_BASS } from '$core/bass';
import { DEFAULT_DRUMS, DRUMS } from '$core/drums';
import type { DrumSettings } from '$core/drums';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi } from '$core/theory';

import { arranged, wide } from './arrange-fixtures';
import type { NoteEvent, Sequence } from '.';

const DEGREES = [1, 6] as const;
const KIT: SoundInfo = { ...wide, id: soundId('test-kit'), family: 'acoustic-kit' };
const BOOM_BAP: DrumSettings = { ...DEFAULT_DRUMS, beat: 'boom-bap' };
const NONE_LEFT: DrumSettings = {
  ...DEFAULT_DRUMS,
  bent: DRUMS.map((drum) => ({ drum, hits: 0, rotate: 0 })),
};

const beat = (settings: DrumSettings) => ({ drums: { sound: KIT, settings } });
const drumsOf = (sequence: Sequence) => sequence.events.filter((e) => e.part === 'drums');
const restOf = (sequence: Sequence) => sequence.events.filter((e) => e.part !== 'drums');

type Hit = readonly [name: string, pitch: number, start: number, velocity: number];

/** Boom bap in 4/4 as the table gives it, each bar; hits that start together by pitch. */
const BAR: readonly Hit[] = [
  ['C1', 36, 0, 1],
  ['F#1', 42, 0, 0.78],
  ['F#1', 42, 2, 0.78],
  ['D1', 38, 4, 1],
  ['F#1', 42, 4, 0.78],
  ['F#1', 42, 6, 0.78],
  ['C1', 36, 7, 0.78],
  ['F#1', 42, 8, 0.78],
  ['D1', 38, 9, 0.42],
  ['C1', 36, 10, 0.78],
  ['F#1', 42, 10, 0.78],
  ['D1', 38, 12, 1],
  ['F#1', 42, 12, 0.78],
  ['F#1', 42, 14, 0.78],
];

function expected(bar: number): readonly NoteEvent[] {
  return BAR.map(([name, pitch, start, velocity]) => ({
    start: bar * 16 + start,
    length: 1,
    pitch: midi(pitch),
    name,
    velocity,
    articulation: 'sustain',
    sound: KIT.id,
    part: 'drums',
  })) as unknown as readonly NoteEvent[];
}

describe('the drum part of an arrangement', () => {
  it('plays the beat’s hits in every bar, on their keys, with names and strengths', () => {
    expect(drumsOf(arranged(DEGREES, beat(BOOM_BAP)))).toEqual([...expected(0), ...expected(1)]);
  });

  it('leaves every other event as it is without the drums', () => {
    const options = { arp: DEFAULT_ARP, bass: DEFAULT_BASS };
    const without = arranged(DEGREES, options);
    const sequence = arranged(DEGREES, { ...options, ...beat(BOOM_BAP) });

    expect(restOf(sequence)).toEqual(without.events);
    expect(sequence.length).toBe(without.length);
  });

  it('comes after the bass where they start together', () => {
    const options = { arp: DEFAULT_ARP, bass: DEFAULT_BASS, ...beat(BOOM_BAP) };
    const first = arranged(DEGREES, options).events.filter((e) => e.start === 0);

    expect(first.map((e) => e.part)).toEqual([
      'chords',
      'chords',
      'chords',
      'arp',
      'bass',
      'drums',
      'drums',
    ]);
  });

  it('keeps the loop’s length when nothing else plays', () => {
    const alone = arranged(DEGREES, { chordsOff: true, ...beat(BOOM_BAP) });

    expect(alone.events).toEqual(drumsOf(alone));
    expect(alone.length).toBe(32);
  });

  it('gives no events with no drum left playing', () => {
    expect(drumsOf(arranged(DEGREES, beat(NONE_LEFT)))).toEqual([]);
  });
});
