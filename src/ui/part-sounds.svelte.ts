/** Which sound each part plays, and which parts have anything to play. */
import { PARTS, chooseSound } from '$core/arrangement';
import type { Part, Sequence, SoundCatalogue } from '$core/arrangement';
import type { SoundId, SoundInfo } from '$core/sound';
import type { Parts } from '$state/parts';

import { soundNotice } from './part-copy.js';

/** The sound each part plays: the saved one, or its replacement when the catalogue lacks it. */
export class PartSounds {
  private readonly chords = $derived(this.choose('chords'));
  private readonly arp = $derived(this.choose('arp'));
  private readonly bass = $derived(this.choose('bass'));
  private readonly drums = $derived(this.choose('drums'));
  private readonly chosen = $derived({
    chords: this.chords,
    arp: this.arp,
    bass: this.bass,
    drums: this.drums,
  });
  readonly of: Readonly<Record<Part, SoundInfo>> = $derived({
    chords: this.chords.sound,
    arp: this.arp.sound,
    bass: this.bass.sound,
    drums: this.drums.sound,
  });
  /** For each part, the line saying that its saved sound is not in the catalogue, else null. */
  readonly noticeOf: Readonly<Record<Part, string | null>> = $derived({
    chords: this.notice('chords'),
    arp: this.notice('arp'),
    bass: this.notice('bass'),
    drums: this.notice('drums'),
  });

  constructor(
    private readonly catalogue: () => SoundCatalogue,
    private readonly parts: () => Parts,
  ) {}

  /** What to save beside a change to a part: its replacement sound, if it has one. */
  kept(part: Part): { readonly sound?: SoundId } {
    const { replaced, sound } = this.chosen[part];

    return replaced ? { sound: sound.id } : {};
  }

  private choose(part: Part) {
    return chooseSound(this.catalogue(), part, this.parts()[part].sound);
  }

  private notice(part: Part): string | null {
    const { replaced, sound } = this.chosen[part];

    return replaced ? soundNotice(sound.name) : null;
  }
}

/** Whether each part has notes in the loop. */
export function soundingParts(sequence: Sequence): Readonly<Record<Part, boolean>> {
  const heard = PARTS.filter((part) => sequence.events.some((event) => event.part === part));

  return {
    chords: heard.includes('chords'),
    arp: heard.includes('arp'),
    bass: heard.includes('bass'),
    drums: heard.includes('drums'),
  };
}
