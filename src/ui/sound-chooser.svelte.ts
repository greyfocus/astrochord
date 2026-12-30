import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import type { SoundId, SoundInfo } from '$core/sound';

import type { LoadOptions } from '$playback/player';

import type { AudioLink, AudioRig } from './audio-link.svelte.js';

/** A chosen sound that the part does not play yet: its download runs, or it failed. */
export interface SoundLoad {
  readonly sound: SoundId;
  readonly status: 'loading' | 'failed';
  /** How much of it has arrived, from 0 to 1. */
  readonly fraction: number;
}

interface Request {
  readonly sound: SoundInfo;
  readonly controller: AbortController;
}

/**
 * Gives a part the sound chosen for it, downloading it first when it needs that; the part keeps
 * its sound until then. Each part has at most one download, on its own.
 */
export class SoundChooser {
  loads: Readonly<Record<Part, SoundLoad | null>> = $state.raw({
    chords: null,
    arp: null,
    bass: null,
    drums: null,
  });
  private readonly requests: Record<Part, Request | null> = {
    chords: null,
    arp: null,
    bass: null,
    drums: null,
  };

  constructor(
    private readonly link: AudioLink,
    private readonly apply: (part: Part, sound: SoundId) => void,
  ) {}

  /** Call in a tap handler: a download starts audio, which needs the gesture. */
  choose(part: Part, sound: SoundInfo): void {
    const load = this.loads[part];

    if (load?.status === 'loading' && load.sound === sound.id) return;

    this.forget(part);

    if (this.isLoaded(sound)) {
      this.apply(part, sound.id);

      return;
    }

    const request = { sound, controller: new AbortController() };

    this.requests[part] = request;
    this.show(part, { sound: sound.id, status: 'loading', fraction: 0 });
    void this.download(part, request, this.link.get());
  }

  /** The user stops the download; the part keeps its sound. */
  cancel(part: Part): void {
    this.forget(part);
  }

  retry(part: Part): void {
    const request = this.requests[part];

    if (request !== null) this.choose(part, request.sound);
  }

  /** Drops a download, so that it is never applied: the part has been given other settings. */
  forget(part: Part): void {
    this.requests[part]?.controller.abort();
    this.requests[part] = null;
    this.show(part, null);
  }

  forgetAll(): void {
    PARTS.forEach((part) => {
      this.forget(part);
    });
  }

  /** Whether the sound can play without a download. Before audio starts, only the built-in can. */
  isLoaded(sound: SoundInfo): boolean {
    if (sound.downloadBytes === 0) return true;

    const arriving = Object.values(this.loads).some(
      (load) => load?.status === 'loading' && load.sound === sound.id,
    );

    return !arriving && this.link.holds(sound.id);
  }

  private async download(
    part: Part,
    request: Request,
    audio: Promise<AudioRig | null>,
  ): Promise<void> {
    const { sound, controller } = request;
    const rig = await audio;
    // Another choice, Cancel or `forget` takes the request's place.
    const stale = () => this.requests[part] !== request;

    if (stale()) return;

    const arrived = await this.fetch(rig, sound.id, {
      signal: controller.signal,
      onProgress: (fraction) => {
        // A load that has failed is aborted: what it still reports must not revive it.
        if (stale() || controller.signal.aborted) return;

        this.show(part, { sound: sound.id, status: 'loading', fraction });
      },
    });

    if (stale()) return;

    if (!arrived) {
      controller.abort();
      this.show(part, { sound: sound.id, status: 'failed', fraction: 0 });

      return;
    }

    this.requests[part] = null;
    this.show(part, null);
    this.apply(part, sound.id);
  }

  /** False when audio did not start, the load failed, or the audio it went to was dropped. */
  private async fetch(rig: AudioRig | null, id: SoundId, options: LoadOptions): Promise<boolean> {
    if (rig === null) return false;

    try {
      await this.link.load(rig, id, options);
    } catch {
      return false;
    }

    return rig === this.link.rig && rig.engine.isLoaded(id);
  }

  private show(part: Part, load: SoundLoad | null): void {
    this.loads = { ...this.loads, [part]: load };
  }
}
