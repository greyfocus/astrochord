import { MIDI_RANGE, SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { MidiRange } from '$core/theory';
import { closeVoicing, transposed } from '$core/voicing';
import type { VoicedChord, VoicedNote } from '$core/voicing';

import type { ArpOctaves } from './types';

/** The arpeggio starts this many octaves above the chord part's close voicing. */
const ARP_OCTAVE_ABOVE = 1;

function span(notes: readonly VoicedNote[]): { bottom: number; top: number } {
  const pitches = notes.map((n) => n.pitch);

  return { bottom: Math.min(...pitches), top: Math.max(...pitches) };
}

/** The chord repeated over the octaves, lowest first, before it is fitted to a range. */
function stacked(base: readonly VoicedNote[], octaves: ArpOctaves): readonly VoicedNote[] {
  return Array.from({ length: octaves }, (_, i) => transposed(base, i)).flat();
}

/** The tones moved by whole octaves: up while the bottom is too low, down while the top is too high. */
function moved(tones: readonly VoicedNote[], range: MidiRange): readonly VoicedNote[] {
  let result = tones;

  while (span(result).bottom < range.low) result = transposed(result, 1);

  while (span(result).top > range.high && span(result).bottom - SEMITONES_PER_OCTAVE >= range.low) {
    result = transposed(result, -1);
  }

  return result;
}

/** The chord's tones over the octaves, lowest first, within the range (top octaves dropped if need be). */
export function arpTones(
  chord: VoicedChord,
  octaves: ArpOctaves,
  range: MidiRange,
): readonly VoicedNote[] {
  // The close voicing is taken where it falls from C3, over the whole MIDI range, not the sound's range.
  const base = transposed(closeVoicing(chord, MIDI_RANGE), ARP_OCTAVE_ABOVE);
  let tones = moved(stacked(base, octaves), range);

  while (span(tones).top > range.high && tones.length > base.length) {
    tones = tones.slice(0, tones.length - base.length);
  }

  const { bottom, top } = span(tones);

  if (bottom < range.low || top > range.high) {
    throw new RangeError(
      `No arpeggio of ${chord.symbol} fits ${String(range.low)} to ${String(range.high)}`,
    );
  }

  return tones;
}

/** The tone at a place counted from the lowest; places past the highest go on in the octave above. */
export function toneAt(tones: readonly VoicedNote[], place: number): VoicedNote {
  const tone = tones[place % tones.length];

  if (tone === undefined) {
    throw new RangeError(`No tone ${String(place)} among ${String(tones.length)}`);
  }

  const { bottom, top } = span(tones);
  const octaves = Math.ceil((top - bottom) / SEMITONES_PER_OCTAVE);
  const above = octaves * Math.floor(place / tones.length) * SEMITONES_PER_OCTAVE;

  return { name: tone.name, pitch: midi(tone.pitch + above) };
}
