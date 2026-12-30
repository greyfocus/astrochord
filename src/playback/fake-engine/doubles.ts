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
  envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
  character: 'For tests.',
  credit: null,
};

/** A second sound for tests, so two parts can sound apart. */
export const TEST_SOUND_2: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-2'),
  name: 'Second test sound',
  family: 'pluck',
  envelope: { attack: seconds(0.02), decay: seconds(0.3), sustain: 0.2, release: seconds(0.25) },
};

/** A sound that goes down to E0, so a bass line in it keeps its own register. */
export const TEST_BASS: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-bass'),
  name: 'Test bass',
  family: 'bass',
  envelope: { attack: seconds(0.015), decay: seconds(0.6), sustain: 0.7, release: seconds(0.1) },
  range: { low: midi(28), high: midi(84) },
};

/** A kit for tests, so the drums have a sound of their own. */
export const TEST_KIT: SoundInfo = {
  ...TEST_SOUND,
  id: soundId('test-kit'),
  name: 'Test kit',
  family: 'acoustic-kit',
  envelope: { attack: seconds(0.001), decay: seconds(0.3), sustain: 0, release: seconds(0.1) },
};
