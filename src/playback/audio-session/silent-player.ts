import './navigator';
import type { ContextControls } from './start-audio';

/** What is used of the audio element that plays silence. */
export interface SilentPlayer {
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
}

/** What tells Safari on a Mac apart. */
export interface SafariHost {
  readonly audioSession?: unknown;
  readonly maxTouchPoints: number;
}

/**
 * Whether the browser can leave a page's context running unheard: Safari on a Mac, seen with
 * Safari 27 (ADR 0037). Only WebKit has the Audio Session API, and only a Mac no touch screen.
 */
export const canRunUnheard = (host: SafariHost): boolean =>
  host.audioSession !== undefined && host.maxTouchPoints === 0;

/** An audio element that plays a stream of the context to which nothing is connected. */
export function createSilentPlayer(
  context: Pick<AudioContext, 'createMediaStreamDestination'>,
): SilentPlayer {
  const element = new Audio();

  element.srcObject = context.createMediaStreamDestination().stream;

  return element;
}

/**
 * Has `player` play from now, inside the tap, until the context is closed: while an audio element
 * plays, Safari lets the page's context be heard too. Each wake starts it again if it has stopped.
 */
export function playSilenceBeside(
  controls: ContextControls,
  player: SilentPlayer,
): ContextControls {
  const start = (): void => {
    // One that fails is tried again on the next tap.
    if (player.paused) player.play().catch(() => undefined);
  };

  start();

  return {
    ...controls,
    wake: () => {
      start();

      return controls.wake();
    },
    close: () => {
      player.pause();
      controls.close();
    },
  };
}
