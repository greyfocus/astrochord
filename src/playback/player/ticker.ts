import type { Ticker } from './engine';

/** What is used of the worker that ticks. */
export type TickWorker = Pick<Worker, 'onmessage' | 'postMessage'>;

export const createTickWorker = (): TickWorker =>
  new Worker(new URL('./tick-worker.ts', import.meta.url), { type: 'module' });

/**
 * Ticks from the page's own timer and from a worker's. In a hidden tab a browser runs the page's
 * timer once a second or less, too seldom for the lookahead; the worker's carries on. The page's
 * serves until the worker has loaded, or if it cannot. A tick more than needed does nothing.
 * Starting it again replaces the tick before.
 */
export function createSteadyTicker(intervalMs: number, worker: TickWorker): Ticker {
  let handle: ReturnType<typeof setInterval> | null = null;

  function stop(): void {
    if (handle !== null) clearInterval(handle);

    handle = null;
    worker.onmessage = null;
    worker.postMessage(null);
  }

  return {
    start(tick) {
      stop();
      handle = setInterval(tick, intervalMs);

      worker.onmessage = () => {
        tick();
      };

      worker.postMessage(intervalMs);
    },
    stop,
  };
}
