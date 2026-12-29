import type { Ticker } from './engine';

/** What is used of the worker that ticks. */
export type TickWorker = Pick<Worker, 'onmessage' | 'postMessage'>;

/** Null where the browser refuses it: the page then does with its own timer. */
export function createTickWorker(): TickWorker | null {
  try {
    return new Worker(new URL('./tick-worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
}

/**
 * Ticks from the page's own timer and from a worker's. In a hidden tab a browser runs the page's
 * timer once a second or less, too seldom for the lookahead; the worker's carries on. The page's
 * serves until the worker has loaded, or if it cannot. A tick more than needed does nothing.
 * Starting it again replaces the tick before. Of several tickers on one worker, the last started
 * has it.
 */
export function createSteadyTicker(intervalMs: number, worker: TickWorker | null): Ticker {
  let handle: ReturnType<typeof setInterval> | null = null;
  let onmessage: (() => void) | null = null;

  function stop(): void {
    if (handle !== null) clearInterval(handle);

    handle = null;

    if (worker !== null && onmessage !== null && worker.onmessage === onmessage) {
      worker.onmessage = null;
      worker.postMessage(null);
    }

    onmessage = null;
  }

  return {
    start(tick) {
      stop();
      handle = setInterval(tick, intervalMs);

      if (worker === null) return;

      onmessage = () => {
        tick();
      };

      worker.onmessage = onmessage;
      worker.postMessage(intervalMs);
    },
    stop,
  };
}
