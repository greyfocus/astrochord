import { describe, expect, it } from 'vitest';

import { arrangeProgression } from '$core/arrangement';
import type { Sequence } from '$core/arrangement';
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { ArpSettings } from '$core/arpeggio';
import type { PatternId } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import { voiceProgression } from '$core/voicing';

import { gridCells } from '.';

const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  character: 'For tests.',
  credit: null,
};

const [tonic] = scaleChords(noteName('C'), 'major', 'triad');

function sequenceOf(pattern: PatternId, arp?: ArpSettings): Sequence {
  if (tonic === undefined) throw new Error('no chord');

  return arrangeProgression({
    chords: [tonic],
    voicings: voiceProgression([tonic], {
      style: 'close',
      voiceLeading: false,
      range: sound.range,
    }),
    meter: '4/4',
    chordPart: { sound, pattern },
    arp:
      arp === undefined
        ? null
        : { sound: { ...sound, id: soundId('arp') }, settings: arp, seed: ARP_SEED },
  });
}

describe('gridCells for the chord part', () => {
  it('shows a block chord as one accented whole start, then held steps', () => {
    const cells = gridCells(sequenceOf('block'), 'chords', 0, '4/4');

    expect(cells).toHaveLength(16);
    expect(cells[0]).toMatchObject({
      step: 0,
      kind: 'start',
      names: ['C3', 'E3', 'G3'],
      whole: true,
      accent: true,
    });
    expect(cells.slice(1).every((c) => c.kind === 'held' && c.names.length === 0)).toBe(true);
  });

  it('shows the bass alone, then the rest, then rests between hits', () => {
    const cells = gridCells(sequenceOf('boom-chick'), 'chords', 0, '4/4');

    expect(cells[0]).toMatchObject({ kind: 'start', names: ['C3'], whole: false });
    expect(cells[4]).toMatchObject({ kind: 'start', names: ['E3', 'G3'], whole: false });
    expect(cells[6]?.kind).toBe('rest');
  });

  it('shows the upper notes starting while the bass is held', () => {
    const cells = gridCells(sequenceOf('ballad'), 'chords', 0, '4/4');

    expect(cells[6]).toMatchObject({ kind: 'start' });
    expect(cells[6]?.names.length).toBeGreaterThan(0);
    expect(cells[6]?.whole).toBe(false);
  });

  it('is all rests for a bar past the end', () => {
    const cells = gridCells(sequenceOf('block'), 'chords', 3, '4/4');

    expect(cells.every((c) => c.kind === 'rest' && !c.accent && !c.whole)).toBe(true);
  });
});

describe('gridCells for the arpeggiator', () => {
  it('starts on every step at 1/16, even for short notes', () => {
    const cells = gridCells(
      sequenceOf('block', { ...DEFAULT_ARP, rate: '1/16', gate: 'short' }),
      'arp',
      0,
      '4/4',
    );

    expect(cells.every((c) => c.kind === 'start')).toBe(true);
  });

  it('leaves a rest where a 1/8 note has already ended', () => {
    const cells = gridCells(sequenceOf('block', DEFAULT_ARP), 'arp', 0, '4/4');

    expect(cells[0]).toMatchObject({ kind: 'start', names: ['C4'], whole: false, accent: true });
    expect(cells[1]?.kind).toBe('rest');
    expect(cells[2]).toMatchObject({ kind: 'start', accent: false });
  });
});

describe('gridCells for the bass', () => {
  it('starts a note on every beat and accents the first', () => {
    if (tonic === undefined) throw new Error('no chord');

    const sequence = arrangeProgression({
      chords: [tonic],
      voicings: [[]],
      meter: '4/4',
      chordPart: null,
      arp: null,
      bass: {
        sound,
        settings: DEFAULT_BASS,
        seed: BASS_SEED,
        key: { tonic: noteName('C'), scale: 'major' },
      },
    });
    const starts = gridCells(sequence, 'bass', 0, '4/4').filter((cell) => cell.kind === 'start');

    expect(starts.map((cell) => [cell.step, cell.accent])).toEqual([
      [0, true],
      [4, false],
      [8, false],
      [12, false],
    ]);
    // The test sound starts at C1, so the line lies an octave up.
    expect(starts[0]?.names).toEqual(['C2']);
  });
});
