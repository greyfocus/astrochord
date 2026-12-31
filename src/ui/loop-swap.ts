import { PARTS } from '$core/arrangement';
import type { Part, PositionMap } from '$core/arrangement';

import type { AudioRig } from './audio-link.svelte.js';
import type { SoundLoader } from './sound-loader.js';
import type { Studio } from './studio.svelte.js';

/** What the conductor does once a swap that had to wait for sounds has ended. */
interface SwapEnd {
  handedOver(rig: AudioRig): void;
  failed(rig: AudioRig): void;
}

/** Applies `first`, then `second`; a step either one drops stays dropped (the player then keeps its position, modulo the new length). */
function composeFollow(first?: PositionMap, second?: PositionMap): PositionMap | undefined {
  if (first === undefined || second === undefined) return first ?? second;

  return (step) => {
    const moved = first(step);

    return moved === null ? null : second(moved);
  };
}

/** Hands a playing loop the studio's sequence, or a whole new loop, once its sounds are ready. */
export class LoopSwap {
  private readonly studio: Studio;
  private readonly sounds: SoundLoader;
  private readonly end: SwapEnd;
  private ticket = 0;
  private queuedFollow: PositionMap | undefined;
  /** The rig whose loop is still to be replaced, tempo and all. */
  private replacing: AudioRig | null = null;
  /** The parts that were on in the loop the player last got. */
  private handed: readonly Part[] = [];

  constructor(studio: Studio, sounds: SoundLoader, end: SwapEnd) {
    this.studio = studio;
    this.sounds = sounds;
    this.end = end;
  }

  /** Whether a whole new loop waits, while the old one sounds on. */
  get pending(): boolean {
    // A dead rig's player is stopped without a word to anyone here.
    return this.replacing?.player.isPlaying() === true;
  }

  /** Notes which parts are on in the loop the player is being given whole, or by a swap. */
  keep(): void {
    this.handed = PARTS.filter((part) => this.studio.partsOn[part]);
  }

  /**
   * Hands a playing loop the studio's sequence. A sound still loading makes it wait
   * (the player would stop on it): one swap stays pending, the latest call finishes it,
   * and the `follow` maps queued meanwhile are composed. A failed load stops the player,
   * so nothing plays that the views do not show.
   */
  swap(rig: AudioRig, follow?: PositionMap): void {
    this.ticket += 1;

    const ticket = this.ticket;
    const queued = composeFollow(this.queuedFollow, follow);

    this.queuedFollow = undefined;

    if (!rig.player.isPlaying()) return;

    if (this.sounds.ready(rig)) {
      this.handOver(rig, queued);

      return;
    }

    this.queuedFollow = queued;
    void this.sounds.loaded(rig).then((ready) => {
      if (ticket !== this.ticket) return;

      this.queuedFollow = undefined;
      this.finish(rig, ready, queued);
    });
  }

  /**
   * The whole loop was replaced: a playing one starts over at the new tempo. Until its sounds
   * are ready, every later swap waits with it.
   */
  replace(rig: AudioRig): void {
    this.replacing = rig.player.isPlaying() ? rig : null;
    this.swap(rig);
  }

  /** Lets a waiting replacement go, so that its load ending later does not start the loop over. */
  drop(): void {
    if (this.replacing === null) return;

    this.replacing = null;
    this.queuedFollow = undefined;
    this.ticket += 1;
  }

  private handOver(rig: AudioRig, follow: PositionMap | undefined): void {
    if (this.replacing !== rig) {
      // Read now, not when the swap was asked for.
      const off = new Set(this.handed.filter((part) => !this.studio.partsOn[part]));

      this.keep();
      const { sequence, settings } = this.studio;

      rig.player.setSequence(sequence, { follow, off, swing: settings.swing });

      return;
    }

    // A new loop starts from its first bar: there is nothing to follow.
    this.replacing = null;
    const { sequence, settings, parts } = this.studio;

    this.keep();
    rig.player.replace(sequence, settings.tempo, settings.swing, {
      levels: parts.levels,
      shapes: parts.shapes,
    });
  }

  private finish(rig: AudioRig, ready: boolean, follow: PositionMap | undefined): void {
    if (!rig.player.isPlaying()) return;

    if (ready) {
      this.handOver(rig, follow);
      this.end.handedOver(rig);
    } else this.end.failed(rig);
  }
}
