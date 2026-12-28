import { describe, expect, it } from 'vitest';

import { arrangeProgression } from '$core/arrangement';
import { PATTERN_IDS } from '$core/rhythm';
import type { PatternId, Strum } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import { METERS, stepsPerBar, seconds } from '$core/time';
import type { Meter } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { VoicingStyle } from '$core/voicing';

import { gridCells, strumPaces } from '.';

const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
  character: 'For tests.',
  family: 'keys',
  credit: null,
};

const [tonic] = scaleChords(noteName('C'), 'major', 'triad');

const [, , , , dominant] = scaleChords(noteName('C'), 'major', 'seventh');

interface Strummed {
  readonly pattern: PatternId;
  readonly strum: Strum;
  readonly meter?: Meter;
  readonly style?: VoicingStyle;
  /** Plays the seventh chord on V in place of the triad on I. */
  readonly seventh?: boolean;
}

function chordsOnly({ pattern, strum, meter = '4/4', style = 'close', seventh }: Strummed) {
  const chord = seventh === true ? dominant : tonic;

  if (chord === undefined) throw new Error('no chord');

  const chords = [chord, chord];

  return arrangeProgression({
    chords,
    voicings: voiceProgression(chords, { style, voiceLeading: true, range: sound.range }),
    meter,
    chordPart: { sound, pattern, strum },
    arp: null,
  });
}

describe('gridCells for a strummed bar', () => {
  it.each(METERS)('are those of the bar with Strum off, for every rhythm in %s', (meter) => {
    for (const pattern of PATTERN_IDS) {
      const cells = (strum: Strum) => {
        const sequence = chordsOnly({ pattern, strum, meter, style: 'spread', seventh: true });

        return [0, 1].map((bar) =>
          gridCells({ sequence, part: 'chords', bar, meter }, stepsPerBar(meter)),
        );
      };

      expect(cells('fast')).toEqual(cells('off'));
      expect(cells('slow')).toEqual(cells('off'));
    }
  });
});

describe('strumPaces', () => {
  const paces = (of: Strummed, bar = 0) => strumPaces(chordsOnly(of), bar, of.meter ?? '4/4');

  it('gives both paces, Slow first, where a bar of Push has both', () => {
    const push = { pattern: 'push', strum: 'slow', style: 'spread', seventh: true } as const;

    expect(paces(push)).toEqual(['slow', 'fast']);
    expect(paces(push, 1)).toEqual(['slow', 'fast']);
  });

  it('gives only the pace the bar has', () => {
    expect(paces({ pattern: 'push', strum: 'slow' })).toEqual(['slow']);
    expect(paces({ pattern: 'push', strum: 'fast' })).toEqual(['fast']);
    expect(paces({ pattern: 'backbeat', strum: 'slow' })).toEqual(['fast']);
  });

  it('gives none where no strike has two notes', () => {
    expect(paces({ pattern: 'broken', strum: 'slow' })).toEqual([]);
    expect(paces({ pattern: 'block', strum: 'off' })).toEqual([]);
    expect(paces({ pattern: 'block', strum: 'slow' }, 2)).toEqual([]);
  });

  it('gives none for a tied bar that only rings on', () => {
    expect(paces({ pattern: 'tied', strum: 'slow' }, 1)).toEqual([]);
  });

  it('gives none for a tied bar that strikes one note', () => {
    const [first, , , , , second] = scaleChords(noteName('C'), 'major', 'triad');

    if (first === undefined || second === undefined) throw new Error('no chord');

    const sequence = arrangeProgression({
      chords: [first, second],
      voicings: voiceProgression([first, second], {
        style: 'close',
        voiceLeading: true,
        range: sound.range,
      }),
      meter: '4/4',
      chordPart: { sound, pattern: 'tied', strum: 'slow' },
      arp: null,
    });

    expect(strumPaces(sequence, 0, '4/4')).toEqual(['slow']);
    expect(strumPaces(sequence, 1, '4/4')).toEqual([]);
  });
});
