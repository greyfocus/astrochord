/** What both of the layout's tests arrange with. */
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi, noteName, scaleChords } from '$core/theory';
import { seconds } from '$core/time';

export const sound: SoundInfo = {
  id: soundId('test'),
  name: 'Test',
  character: 'For tests.',
  family: 'keys',
  range: { low: midi(28), high: midi(96) },
  envelope: { attack: seconds(0), decay: seconds(0), sustain: 1, release: seconds(0) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  credit: null,
};

/** The triads of C major, from the tonic. */
export const TRIADS = scaleChords(noteName('C'), 'major', 'triad');
