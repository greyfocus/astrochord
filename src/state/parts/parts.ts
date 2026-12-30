import { PITCHED_PARTS } from '$core/arrangement';
import type { Part, PitchedPart } from '$core/arrangement';
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { BassSettings } from '$core/bass';
import { DEFAULT_DRUMS } from '$core/drums';
import type { BentDrum, DrumSettings } from '$core/drums';
import { CHORD_SEED, DEFAULT_PATTERN, DEFAULT_STRUM } from '$core/rhythm';
import type { PatternId, Strum } from '$core/rhythm';
import { DEFAULT_SHAPE, FULL_LEVEL, sameShape } from '$core/sound';
import type { Level, Shape, SoundId } from '$core/sound';
import type { VoicingStyle } from '$core/voicing';

/** How the chord part is played and whether it plays; a `null` sound is the catalogue's default for the part. */
export interface ChordPartSettings {
  readonly on: boolean;
  readonly voicing: VoicingStyle;
  readonly voiceLeading: boolean;
  readonly pattern: PatternId;
  readonly strum: Strum;
  readonly sound: SoundId | null;
  /** The seed of the rhythm Invent. */
  readonly seed: number;
}

/** The arpeggiator: its own settings, whether it plays, its sound and the seed of its random notes and its riff. */
export interface ArpPartSettings extends ArpSettings {
  readonly on: boolean;
  readonly sound: SoundId | null;
  readonly seed: number;
}

/** The bass line: its own settings, whether it plays, its sound and the seed of Walking's line. */
export interface BassPartSettings extends BassSettings {
  readonly on: boolean;
  readonly sound: SoundId | null;
  readonly seed: number;
}

/** The drums: their beat, whether they play and their kit. */
export interface DrumPartSettings extends DrumSettings {
  readonly on: boolean;
  readonly sound: SoundId | null;
}

/** How the parts are played; kept between visits. */
export interface Parts {
  readonly chords: ChordPartSettings;
  readonly arp: ArpPartSettings;
  readonly bass: BassPartSettings;
  readonly drums: DrumPartSettings;
  /** Beside the settings, not in them: a level changes no note, so nothing is arranged again. */
  readonly levels: Readonly<Record<Part, Level>>;
  /** How each part's notes start and fade; beside the settings for the same reason. */
  readonly shapes: Readonly<Record<PitchedPart, Shape>>;
}

export const DEFAULT_PARTS: Parts = {
  chords: {
    on: true,
    voicing: 'close',
    voiceLeading: true,
    pattern: DEFAULT_PATTERN,
    strum: DEFAULT_STRUM,
    sound: null,
    seed: CHORD_SEED,
  },
  arp: { ...DEFAULT_ARP, on: false, sound: null, seed: ARP_SEED },
  bass: { ...DEFAULT_BASS, on: false, sound: null, seed: BASS_SEED },
  drums: { ...DEFAULT_DRUMS, on: false, sound: null },
  levels: { chords: FULL_LEVEL, arp: FULL_LEVEL, bass: FULL_LEVEL, drums: FULL_LEVEL },
  shapes: { chords: DEFAULT_SHAPE, arp: DEFAULT_SHAPE, bass: DEFAULT_SHAPE },
};

/** Whether every part that has a shape has the same one in both. */
export function sameShapes(a: Parts['shapes'], b: Parts['shapes']): boolean {
  return PITCHED_PARTS.every((part) => sameShape(a[part], b[part]));
}

function sameBends(a: readonly BentDrum[], b: readonly BentDrum[]): boolean {
  return (
    a.length === b.length &&
    a.every(({ drum, hits, rotate }, at) => {
      const other = b[at];

      return other?.drum === drum && other.hits === hits && other.rotate === rotate;
    })
  );
}

/** Equal by value, the bends too, whose lists are never the same object after a reload. */
export function sameDrums(a: DrumPartSettings, b: DrumPartSettings): boolean {
  const plain = ['on', 'beat', 'seed', 'sound'] as const;

  return plain.every((field) => a[field] === b[field]) && sameBends(a.bent, b.bent);
}
