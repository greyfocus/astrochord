import { ARP_SEED } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { BASS_SEED } from '$core/bass';
import type { BassSettings } from '$core/bass';
import type { PatternId } from '$core/rhythm';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import type { Degree, ScaleChord } from '$core/theory';
import { voiceProgression } from '$core/voicing';
import type { VoicingStyle } from '$core/voicing';

import { arrangeProgression } from './arrange';
import type { Sequence } from './arrange';

const triads = scaleChords(noteName('C'), 'major', 'triad');
const sevenths = scaleChords(noteName('C'), 'major', 'seventh');

function onDegree(chords: readonly ScaleChord[], n: Degree): ScaleChord {
  const found = chords.find((t) => t.degree === n);

  if (found === undefined) throw new Error(`No chord on degree ${String(n)}`);

  return found;
}

/** The C major triad on a degree. */
export function degree(n: Degree): ScaleChord {
  return onDegree(triads, n);
}

/** The C major seventh chord on a degree. */
export function seventh(n: Degree): ScaleChord {
  return onDegree(sevenths, n);
}

export const wide: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  character: 'For tests.',
  credit: null,
};

export const other: SoundInfo = { ...wide, id: soundId('other') };

export const narrow: SoundInfo = { ...other, range: { low: midi(66), high: midi(84) } };

/** A sound that goes down to E0, so the bass keeps its own register. */
export const bassSound: SoundInfo = {
  ...wide,
  id: soundId('bass'),
  range: { low: midi(28), high: midi(84) },
};

interface ArrangedOptions {
  style?: VoicingStyle;
  /** Arranges a bass line with these settings, in C major. */
  bass?: BassSettings;
  pattern?: PatternId;
  meter?: '4/4' | '3/4';
  arp?: ArpSettings;
  arpSound?: SoundInfo;
  seed?: number;
  /** Arranges with no chord part. */
  chordsOff?: boolean;
}

/** The chords arranged in one bar each, close voiced with voice leading. */
export function arrangedChords(
  chords: readonly ScaleChord[],
  options: ArrangedOptions = {},
): Sequence {
  const voicings = voiceProgression(chords, {
    style: options.style ?? 'close',
    voiceLeading: true,
    range: wide.range,
  });

  return arrangeProgression({
    chords,
    voicings,
    meter: options.meter ?? '4/4',
    chordPart:
      options.chordsOff === true ? null : { sound: wide, pattern: options.pattern ?? 'block' },
    arp:
      options.arp === undefined
        ? null
        : {
            sound: options.arpSound ?? other,
            settings: options.arp,
            seed: options.seed ?? ARP_SEED,
          },
    bass:
      options.bass === undefined
        ? null
        : {
            sound: bassSound,
            settings: options.bass,
            seed: BASS_SEED,
            key: { tonic: noteName('C'), scale: 'major' },
          },
  });
}

/** The triads on the degrees, arranged one bar each. */
export function arranged(degrees: readonly Degree[], options: ArrangedOptions = {}): Sequence {
  return arrangedChords(degrees.map(degree), options);
}
