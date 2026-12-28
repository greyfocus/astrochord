import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { BASS_SEED, DEFAULT_BASS } from '$core/bass';
import type { BassSettings } from '$core/bass';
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

/** How the parts are played; kept between visits. */
export interface Parts {
  readonly chords: ChordPartSettings;
  readonly arp: ArpPartSettings;
  readonly bass: BassPartSettings;
  /** Beside the settings, not in them: a level changes no note, so nothing is arranged again. */
  readonly levels: Readonly<Record<Part, Level>>;
  /** How each part's notes start and fade; beside the settings for the same reason. */
  readonly shapes: Readonly<Record<Part, Shape>>;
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
  levels: { chords: FULL_LEVEL, arp: FULL_LEVEL, bass: FULL_LEVEL },
  shapes: { chords: DEFAULT_SHAPE, arp: DEFAULT_SHAPE, bass: DEFAULT_SHAPE },
};

/** Whether every part has the same shape in both. */
export function sameShapes(a: Parts['shapes'], b: Parts['shapes']): boolean {
  return PARTS.every((part) => sameShape(a[part], b[part]));
}
