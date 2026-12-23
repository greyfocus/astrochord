import { ARP_SEED, DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { DEFAULT_PATTERN } from '$core/rhythm';
import type { PatternId } from '$core/rhythm';
import type { SoundId } from '$core/sound';
import type { VoicingStyle } from '$core/voicing';

/** How the chord part is played and whether it plays; a `null` sound is the catalogue's default for the part. */
export interface ChordPartSettings {
  readonly on: boolean;
  readonly voicing: VoicingStyle;
  readonly voiceLeading: boolean;
  readonly pattern: PatternId;
  readonly sound: SoundId | null;
}

/** The arpeggiator: its own settings, whether it plays, its sound and the seed of its random notes and its riff. */
export interface ArpPartSettings extends ArpSettings {
  readonly on: boolean;
  readonly sound: SoundId | null;
  readonly seed: number;
}

/** How both parts are played; kept between visits. */
export interface Parts {
  readonly chords: ChordPartSettings;
  readonly arp: ArpPartSettings;
}

export const DEFAULT_PARTS: Parts = {
  chords: { on: true, voicing: 'close', voiceLeading: true, pattern: DEFAULT_PATTERN, sound: null },
  arp: { ...DEFAULT_ARP, on: false, sound: null, seed: ARP_SEED },
};
