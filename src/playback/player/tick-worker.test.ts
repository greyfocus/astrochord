import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const scope: {
  onmessage: ((event: { data: number | null }) => void) | null;
  postMessage: () => void;
} = { onmessage: null, postMessage: vi.fn() };

const send = (data: number | null) => scope.onmessage?.({ data });

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('self', scope);
  await import('./tick-worker');
});

afterEach(() => {
  send(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('ticks at the interval last asked for, until it is stopped', () => {
  send(null);
  send(100);
  send(25);
  vi.advanceTimersByTime(100);
  expect(scope.postMessage).toHaveBeenCalledTimes(4);
  send(null);
  vi.advanceTimersByTime(100);
  expect(scope.postMessage).toHaveBeenCalledTimes(4);
});
