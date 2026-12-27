import { describe, expect, it } from 'vitest';

import { DEFAULT_ARP } from '$core/arpeggio';
import { DEFAULT_BASS } from '$core/bass';
import type { PatternId } from '$core/rhythm';
import type { Degree } from '$core/theory';
import { METERS, stepsPerBar } from '$core/time';
import { voiceProgression } from '$core/voicing';

import { arrangeProgression } from './arrange';
import { arranged, degree, wide } from './arrange-fixtures';
import type { Sequence } from './events';

/** The chord part as "start pitch length". */
const notes = ({ events }: Sequence) =>
  events.filter((e) => e.part === 'chords').map((e) => [e.start, e.pitch, e.length].join(' '));

const tiedOver = (degrees: readonly Degree[]) => arranged(degrees, { pattern: 'tied' });

/** How long the longest note rings. */
function longest(sequence: Sequence) {
  return Math.max(...sequence.events.map((e) => e.length));
}

describe('the chords tied', () => {
  // With voice leading, C and E of I ring on into vi; G gives way to A.
  it('keeps the keys two chords share ringing over both bars', () => {
    const sequence = tiedOver([1, 6]);

    expect(notes(sequence)).toEqual(['0 60 32', '0 64 32', '0 67 16', '16 69 16']);
  });

  it('keeps a key shared by three bars, and by all, ringing through them', () => {
    expect(longest(tiedOver([1, 6, 4, 2]))).toBe(48);
    expect(longest(tiedOver([1, 6, 4, 1]))).toBe(64);
  });

  it('strikes nothing in the bar of a repeated chord', () => {
    expect(notes(tiedOver([1, 1]))).toEqual(['0 60 32', '0 64 32', '0 67 32']);
  });

  it('plays one chord as Block does', () => {
    expect(tiedOver([1])).toEqual(arranged([1], { pattern: 'block' }));
  });

  it('plays chords that share nothing as Block does', () => {
    expect(tiedOver([1, 2])).toEqual(arranged([1, 2], { pattern: 'block' }));
  });

  it('ends at the loop’s end and strikes every note of bar 1 again', () => {
    const sequence = tiedOver([1, 4, 1]);

    // C rings through all three bars; E and G are struck again after IV.
    expect(notes(sequence)).toEqual([
      '0 60 48',
      '0 64 16',
      '0 67 16',
      '16 65 16',
      '16 69 16',
      '32 64 16',
      '32 67 16',
    ]);
    expect(sequence.length).toBe(48);
  });

  it.each([false, true])('ties what the voicings share (voice leading: %s)', (voiceLeading) => {
    const chords = [degree(1), degree(3)];
    const voicings = voiceProgression(chords, {
      style: 'close',
      voiceLeading,
      range: wide.range,
    });
    const sequence = arrangeProgression({
      chords,
      voicings,
      meter: '4/4',
      chordPart: { sound: wide, pattern: 'tied' },
      arp: null,
    });
    const [first = [], second = []] = voicings.map((voicing) => voicing.map((n) => n.pitch));
    const shared = first.filter((pitch) => second.includes(pitch));

    expect(shared).not.toEqual([]);
    expect(sequence.events).toHaveLength(first.length + second.length - shared.length);
    expect(sequence.events.filter((e) => e.length === 32).map((e) => e.pitch)).toEqual(shared);
  });

  it.each(METERS)('rings for whole bars in %s', (meter) => {
    const sequence = arranged([1, 1], { pattern: 'tied', meter });

    expect(sequence.events.map((e) => e.length)).toEqual(Array(3).fill(2 * stepsPerBar(meter)));
  });

  it('leaves the arpeggio and the bass beside it as they were', () => {
    const beside = (pattern: PatternId) =>
      arranged([1, 6, 1], { pattern, arp: DEFAULT_ARP, bass: DEFAULT_BASS }).events.filter(
        (e) => e.part !== 'chords',
      );

    expect(beside('tied')).toEqual(beside('block'));
  });
});
