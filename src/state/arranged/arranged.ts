import { arrangeProgression, chooseSound } from '$core/arrangement';
import type { Part, Sequence, SoundCatalogue } from '$core/arrangement';
import { resolveChords } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import type { SoundInfo } from '$core/sound';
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

/** What the parts that are on play. */
export function sequenceOf(input: {
  readonly key: Key;
  readonly chords: readonly Chord[];
  readonly voicings: readonly (readonly VoicedNote[])[];
  readonly meter: Meter;
  readonly parts: Pick<Parts, Part>;
  readonly sounds: PartSounds;
}): Sequence {
  const { key, chords, voicings, meter, sounds } = input;
  const { chords: chordPart, arp, bass, drums } = input.parts;

  return arrangeProgression({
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
  const { meter } = settings;

  return { key, chords, sequence: sequenceOf({ key, chords, voicings, meter, parts, sounds }) };
}
