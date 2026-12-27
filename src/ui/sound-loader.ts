import type { Sequence } from '$core/arrangement';
import type { SoundId, SoundInfo } from '$core/sound';

import type { AudioLink, AudioRig } from './audio-link.svelte.js';

/** Loads the sounds the loop needs, and one more when asked, before anything plays. */
export class SoundLoader {
  private readonly link: AudioLink;
  private readonly sequence: () => Sequence;

  /** `sequence` is read again on every check, so a change made while loading is loaded too. */
  constructor(link: AudioLink, sequence: () => Sequence) {
    this.link = link;
    this.sequence = sequence;
  }

  /** Whether the loop's sounds, and `also`, are loaded. */
  ready(rig: AudioRig, also?: SoundInfo): boolean {
    return this.neededSounds(also).every((id) => rig.engine.isLoaded(id));
  }

  /**
   * Loads what the loop needs, and again whatever is asked for meanwhile, until
   * nothing new is wanted. False, with the player untouched, when a load does not take, or
   * fails while what is wanted is still what was asked for.
   */
  async loaded(rig: AudioRig, also?: SoundInfo): Promise<boolean> {
    let tried = '';

    for (;;) {
      const ids = this.neededSounds(also);
      const key = ids.join();

      if (key === tried) return this.ready(rig, also);

      tried = key;

      try {
        await Promise.all(ids.map((id) => this.link.load(rig, id)));
      } catch {
        // The failed sound may be one nothing wants any more: then what is wanted now is asked for.
        if (this.neededSounds(also).join() === tried) return false;
      }
    }
  }

  /** Loads `sound` alone, whatever the loop needs. False when the load fails or does not take. */
  async soundLoaded(rig: AudioRig, sound: SoundInfo): Promise<boolean> {
    try {
      await this.link.load(rig, sound.id);

      return rig.engine.isLoaded(sound.id);
    } catch {
      return false;
    }
  }

  /** The sounds of the loop's notes, and `also`, once each. */
  private neededSounds(also?: SoundInfo): readonly SoundId[] {
    const played = this.sequence().events.map((e) => e.sound);

    return [...played, ...(also === undefined ? [] : [also.id])].filter(
      (id, index, all) => all.indexOf(id) === index,
    );
  }
}
