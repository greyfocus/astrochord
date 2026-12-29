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

/** An audio element that plays a stream of the context, which carries only zeros. */
export function createSilentPlayer(
  context: Pick<AudioContext, 'createConstantSource' | 'createMediaStreamDestination'>,
): SilentPlayer {
  const element = new Audio();
  const zeros = context.createConstantSource();
  const destination = context.createMediaStreamDestination();

  // WebKit takes nothing from a destination that no source feeds, and the element would not start.
  zeros.offset.value = 0;
  zeros.connect(destination);
  zeros.start();
  element.srcObject = destination.stream;

  return element;
}

/** Runs what sound can do without: a failure is left for the next tap. */
function attempt(run: () => void): void {
  try {
    run();
  } catch {
    // The sound itself goes on.
  }
}

/**
 * Has a player from `create` play from now, inside the tap, until the context is closed: while an
 * audio element plays, Safari lets the page's context be heard too. Each wake starts it again if it
 * has stopped. Without a player the controls work as they did.
 */
export function playSilenceBeside(
  controls: ContextControls,
  create: () => SilentPlayer,
): ContextControls {
  let player: SilentPlayer | null = null;

  const start = (): void => {
    attempt(() => {
      player ??= create();

      if (player.paused) player.play().catch(() => undefined);
    });
  };

  start();

  return {
    ...controls,
    wake: () => {
      start();

      return controls.wake();
    },
    close: () => {
      attempt(() => {
        player?.pause();
      });
      controls.close();
    },
  };
}
