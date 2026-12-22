import type { SoundId } from '$core/sound';
import type { ContextControls } from '$playback/audio-session';
import type { Player, SoundEngine } from '$playback/player';

/** What the page needs once audio is connected. */
export interface AudioRig extends ContextControls {
  readonly player: Player;
  readonly engine: SoundEngine;
}

export type ConnectAudio = () => Promise<AudioRig>;

export type AudioStatus = 'off' | 'starting' | 'on' | 'paused' | 'failed';

function statusOf(running: boolean): AudioStatus {
  return running ? 'on' : 'paused';
}

/**
 * Connects audio on the first tap and wakes it on every later one. A rig whose context stays dead
 * after a wake (WebKit can fail to restart it) is dropped, and the next tap connects a fresh one.
 */
export class AudioLink {
  status: AudioStatus = $state('off');
  rig: AudioRig | null = $state.raw(null);
  /** Counts the loads that have ended: an engine cannot say when what it has changes. */
  private loadsEnded = $state(0);
  private readonly connect: ConnectAudio;
  private pending: Promise<AudioRig | null> | null = null;

  constructor(connect: ConnectAudio) {
    this.connect = connect;
  }

  /** Call first in a tap handler: `connect` and `wake` must run in the gesture. */
  get(): Promise<AudioRig | null> {
    if (this.rig !== null) {
      const rig = this.rig;

      void rig
        .wake()
        .then((alive) => {
          if (!alive && this.rig === rig) this.drop(rig);
        })
        .catch(() => undefined);

      return Promise.resolve(rig);
    }

    this.pending ??= this.open();

    return this.pending;
  }

  /** Loads `sound` into `rig`'s engine. Every load goes through here, so `holds` stays true. */
  async load(rig: AudioRig, ...request: Parameters<SoundEngine['load']>): Promise<void> {
    try {
      await rig.engine.load(...request);
    } finally {
      this.loadsEnded += 1;
    }
  }

  /** Whether the connected engine has the sound; asked again when the rig or a load changes. */
  holds(sound: SoundId): boolean {
    // The count is never negative: reading it is what makes the asker ask again.
    return this.loadsEnded >= 0 && this.rig?.engine.isLoaded(sound) === true;
  }

  private open(): Promise<AudioRig | null> {
    this.status = 'starting';

    return this.start().then(
      (rig) => {
        this.rig = rig;
        // While not running it stays 'starting': the first resume may still settle, and the next
        // report decides between 'on' and 'paused'.
        this.status = rig.running() ? 'on' : 'starting';
        rig.onRunningChange((running) => {
          if (this.rig === rig) this.status = statusOf(running);
        });

        return rig;
      },
      () => {
        this.status = 'failed';
        // The next tap connects again; calls made meanwhile shared this attempt.
        this.pending = null;

        return null;
      },
    );
  }

  private drop(rig: AudioRig): void {
    this.rig = null;
    this.pending = null;
    this.status = 'paused';

    const steps = [
      () => {
        rig.player.stop();
      },
      () => {
        rig.engine.dispose();
      },
      () => {
        rig.close();
      },
    ];

    steps.forEach((step) => {
      try {
        step();
      } catch {
        // The context is being thrown away: one failed step must not skip the others.
      }
    });
  }

  /** Calls `connect` now, turning a synchronous throw into a rejection. */
  private start(): Promise<AudioRig> {
    return new Promise<AudioRig>((resolve) => {
      resolve(this.connect());
    });
  }
}
