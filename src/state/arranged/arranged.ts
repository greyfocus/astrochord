import { inTriplets } from '$core/arpeggio';
import { arrangeProgression, chooseSound } from '$core/arrangement';
import type { Part, Sequence, SoundCatalogue } from '$core/arrangement';
import { beatInTriplets } from '$core/drums';
import { resolveChords } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import type { SoundInfo } from '$core/sound';
import { swungSequence } from '$core/swing';
import type { Swing } from '$core/swing';
import type { Meter } from '$core/time';
import { voiceProgression } from '$core/voicing';
import type { VoicedNote } from '$core/voicing';
import type { ChordPartSettings, Parts } from '$state/parts';
import type { LoopContent } from '$state/records';
import { keyOf } from '$state/settings';

export type PartSounds = Readonly<Record<Part, SoundInfo>>;

/** The chords voiced once: the chord part plays them and the arpeggiator is built on them. */
export function voicingsOf(
  chords: readonly Chord[],
  part: ChordPartSettings,
  sound: SoundInfo,
): readonly (readonly VoicedNote[])[] {
  return voiceProgression(chords, {
    style: part.voicing,
    voiceLeading: part.voiceLeading,
    range: sound.range,
  });
}

/** The parts written in triplets, which no swing moves. */
function tripletParts({ arp, drums }: Pick<Parts, 'arp' | 'drums'>, meter: Meter): Set<Part> {
  const still = new Set<Part>();

  if (inTriplets(arp.rate, meter)) still.add('arp');

  if (beatInTriplets(drums, meter)) still.add('drums');

  return still;
}

/** What the parts that are on play, swung last. */
export function sequenceOf(input: {
  readonly key: Key;
  readonly chords: readonly Chord[];
  readonly voicings: readonly (readonly VoicedNote[])[];
  readonly meter: Meter;
  readonly swing: Swing;
  readonly parts: Pick<Parts, Part>;
  readonly sounds: PartSounds;
}): Sequence {
  const { key, chords, voicings, meter, sounds } = input;
  const { chords: chordPart, arp, bass, drums } = input.parts;

  const straight = arrangeProgression({
    chords,
    voicings,
    meter,
    chordPart: chordPart.on
      ? {
          sound: sounds.chords,
          pattern: chordPart.pattern,
          seed: chordPart.seed,
          strum: chordPart.strum,
        }
      : null,
    arp: arp.on ? { sound: sounds.arp, settings: arp, seed: arp.seed } : null,
    bass: bass.on ? { sound: sounds.bass, settings: bass, seed: bass.seed, key } : null,
    drums: drums.on ? { sound: sounds.drums, settings: drums } : null,
  });

  return swungSequence(straight, input.swing, tripletParts(input.parts, meter));
}

/** A loop worked out from its settings alone, as the studio would. */
export function arrangeLoop(
  loop: LoopContent,
  catalogue: SoundCatalogue,
): { readonly key: Key; readonly chords: readonly Chord[]; readonly sequence: Sequence } {
  const { settings, progression, parts } = loop;
  const soundOf = (part: Part) => chooseSound(catalogue, part, parts[part].sound).sound;
  const sounds = {
    chords: soundOf('chords'),
    arp: soundOf('arp'),
    bass: soundOf('bass'),
    drums: soundOf('drums'),
  };
  const key = keyOf(settings);
  const chords = resolveChords(key, progression);
  const voicings = voicingsOf(chords, parts.chords, sounds.chords);
  const { meter, swing } = settings;
  const sequence = sequenceOf({ key, chords, voicings, meter, swing, parts, sounds });

  return { key, chords, sequence };
}
