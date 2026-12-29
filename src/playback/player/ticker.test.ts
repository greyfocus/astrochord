import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSteadyTicker, createTickWorker } from './ticker';
import type { TickWorker } from './ticker';

const idleWorker = (): TickWorker => ({ onmessage: null, postMessage: vi.fn() });

describe('createSteadyTicker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ticks every interval after start', () => {
    const ticker = createSteadyTicker(25, idleWorker());
    const tick = vi.fn();

    ticker.start(tick);
    vi.advanceTimersByTime(24);
    expect(tick).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(1);
    expect(tick).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(50);
    expect(tick).toHaveBeenCalledTimes(3);
    ticker.stop();
  });

  it('does not tick after stop', () => {
    const ticker = createSteadyTicker(25, idleWorker());
    const tick = vi.fn();

    ticker.start(tick);
    ticker.stop();
    vi.advanceTimersByTime(100);

    expect(tick).not.toHaveBeenCalled();
  });

  it('keeps one interval when started twice', () => {
    const ticker = createSteadyTicker(25, idleWorker());
    const first = vi.fn();
    const second = vi.fn();

    ticker.start(first);
    ticker.start(second);
    vi.advanceTimersByTime(25);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    ticker.stop();
  });

  it('stops safely when never started', () => {
    expect(() => {
      createSteadyTicker(25, idleWorker()).stop();
    }).not.toThrow();
  });

  it('ticks with the worker too, between its start and its stop', () => {
    const worker = idleWorker();
    const ticker = createSteadyTicker(25, worker);
    const tick = vi.fn();

    const post = () => {
      worker.onmessage?.call(worker as Worker, new MessageEvent('message'));
    };

    ticker.start(tick);
    expect(worker.postMessage).toHaveBeenLastCalledWith(25);
    post();
    expect(tick).toHaveBeenCalledOnce();
    ticker.stop();
    expect(worker.postMessage).toHaveBeenLastCalledWith(null);
    // One already on its way as it stopped.
    post();
    expect(tick).toHaveBeenCalledOnce();
  });

  it('one stopped late leaves the worker to the one started since', () => {
    const worker = idleWorker();
    const old = createSteadyTicker(25, worker);
    const next = createSteadyTicker(25, worker);

    old.start(vi.fn());
    next.start(vi.fn());
    old.stop();
    expect(worker.onmessage).not.toBeNull();
    expect(worker.postMessage).toHaveBeenLastCalledWith(25);
    next.stop();
    expect(worker.onmessage).toBeNull();
  });

  it('does with the page’s timer where there is no worker', () => {
    const ticker = createSteadyTicker(25, null);
    const tick = vi.fn();

    ticker.start(tick);
    vi.advanceTimersByTime(50);
    expect(tick).toHaveBeenCalledTimes(2);
    ticker.stop();
    vi.advanceTimersByTime(50);
    expect(tick).toHaveBeenCalledTimes(2);
  });
});

it('there is no worker where the browser refuses one', () => {
  vi.stubGlobal(
    'Worker',
    vi.fn(() => {
      throw new Error('refused');
    }),
  );
  expect(createTickWorker()).toBeNull();
  vi.unstubAllGlobals();
});

it('the worker is a module of its own', () => {
  const Worker = vi.fn();

  vi.stubGlobal('Worker', Worker);
  createTickWorker();
  vi.unstubAllGlobals();

  const [address, options] = Worker.mock.calls[0] as [URL, WorkerOptions];

  expect(address.href).toContain('tick-worker');
  expect(options).toEqual({ type: 'module' });
});
