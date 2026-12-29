/**
 * Runs in a worker, whose timers keep time while the page is hidden. A number starts a tick every
 * that many milliseconds, in place of the one before; null stops it.
 */
let handle: ReturnType<typeof setInterval> | null = null;

self.onmessage = ({ data: intervalMs }: MessageEvent<number | null>): void => {
  if (handle !== null) clearInterval(handle);

  handle = null;

  if (intervalMs === null) return;

  handle = setInterval(() => {
    self.postMessage(null);
  }, intervalMs);
};

export {};
