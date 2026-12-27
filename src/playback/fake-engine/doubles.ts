import { midi } from '$core/theory';
import { seconds, type Seconds } from '$core/time';
import { soundId, type SoundInfo } from '$core/sound';
import type { Clock, Ticker } from '$playback/player';

/** A clock the test moves by hand. */
export class ManualClock implements Clock {
  time: Seconds = seconds(0);

  now(): Seconds {
    return this.time;
  }
}

/** A ticker the test runs by hand, counting its starts and stops. */
export class ManualTicker implements Ticker {
  starts = 0;
  stops = 0;
  private callback: (() => void) | null = null;

  start(tick: () => void): void {
    this.starts += 1;
    this.callback = tick;
  }

  stop(): void {
    this.stops += 1;
    this.callback = null;
  }

  tick(): void {
    this.callback?.();
  }
}

/** A sound for tests, with the electric piano's range. */
export const TEST_SOUND: SoundInfo = {
  id: soundId('test'),
  name: 'Test sound',
  family: 'keys',
  range: { low: midi(36), high: midi(96) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  character: 'For tests.',
  credit: null,
};

/** A second sound for tests, so two parts can sound apart. */
export const TEST_SOUND_2: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-2'),
  name: 'Second test sound',
  family: 'pluck',
};

/** A sound that goes down to E0, so a bass line in it keeps its own register. */
export const TEST_BASS: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-bass'),
  name: 'Test bass',
  family: 'bass',
  range: { low: midi(28), high: midi(84) },
};
