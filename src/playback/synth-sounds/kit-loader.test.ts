import { describe, expect, it, vi } from 'vitest';

import { DRUMS } from '$core/drums';

import { SharedLoads, kitSamples, pageTurn } from './kit-loader';

const SAMPLE_RATE = 44100;
/** Samples a second at which a hit is short enough to need no pause within it. */
const LOW_RATE = 500;

describe('kitSamples', () => {
  it('makes all seven drums, resting between them', async () => {
    const rest = vi.fn(() => Promise.resolve());

    const samples = await kitSamples('room-kit', LOW_RATE, { rest });

    expect(Object.keys(samples).sort()).toEqual([...DRUMS].sort());
    // A hit this short has one run to sound it and one to scale it.
    expect(rest).toHaveBeenCalledTimes(2 * DRUMS.length);
  });

  it('rests within a long hit too', async () => {
    const rest = vi.fn(() => Promise.resolve());

    await kitSamples('room-kit', SAMPLE_RATE, { rest });

    expect(rest.mock.calls.length).toBeGreaterThan(DRUMS.length * 10);
  });

  it('rejects once aborted and works out no more', async () => {
    const stop = new AbortController();
    const rest = vi.fn(() => {
      stop.abort();

      return Promise.resolve();
    });

    const load = kitSamples('room-kit', SAMPLE_RATE, { rest, signal: stop.signal });

    await expect(load).rejects.toMatchObject({ name: 'AbortError' });
    expect(rest).toHaveBeenCalledTimes(1);
  });
});

it('gives the page its turn without a timer', async () => {
  vi.useFakeTimers();

  await expect(pageTurn()).resolves.toBeUndefined();

  vi.useRealTimers();
});

/** Work that ends when the test says so. */
function held() {
  let end = (): void => undefined;
  let fail = (): void => undefined;
  const signals: AbortSignal[] = [];
  const work = vi.fn((signal: AbortSignal) => {
    signals.push(signal);

    return new Promise<void>((resolve, reject) => {
      end = resolve;

      fail = () => {
        reject(new Error('failed'));
      };
    });
  });

  return {
    work,
    signals,
    end: () => {
      end();
    },
    fail: () => {
      fail();
    },
  };
}

describe('SharedLoads', () => {
  it('does the work of a load under way once', async () => {
    const loads = new SharedLoads<string>();
    const { work, end } = held();

    const both = [loads.load('a', work), loads.load('a', work, new AbortController().signal)];

    end();
    await Promise.all(both);

    expect(work).toHaveBeenCalledTimes(1);
  });

  it('starts anew after a load that failed', async () => {
    const loads = new SharedLoads<string>();
    const { work, fail, end } = held();

    const first = loads.load('a', work);

    fail();
    await expect(first).rejects.toThrow('failed');
    const second = loads.load('a', work);

    end();
    await second;

    expect(work).toHaveBeenCalledTimes(2);
  });

  it('ends the work when the only one waiting aborts', async () => {
    const loads = new SharedLoads<string>();
    const { work, signals } = held();
    const caller = new AbortController();

    const load = loads.load('a', work, caller.signal);

    caller.abort();

    await expect(load).rejects.toMatchObject({ name: 'AbortError' });
    expect(signals[0]?.aborted).toBe(true);
  });

  it('keeps the work while another waits', async () => {
    const loads = new SharedLoads<string>();
    const { work, signals, end } = held();
    const caller = new AbortController();

    const left = loads.load('a', work, caller.signal);
    const stays = loads.load('a', work);

    caller.abort();

    await expect(left).rejects.toMatchObject({ name: 'AbortError' });
    end();
    await stays;
    expect(signals[0]?.aborted).toBe(false);
  });

  it('starts no work for a caller already aborted', async () => {
    const loads = new SharedLoads<string>();
    const { work } = held();

    await expect(loads.load('a', work, AbortSignal.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(work).not.toHaveBeenCalled();
  });

  it('leaves a later load alone when a caller of one already ended aborts', async () => {
    const loads = new SharedLoads<string>();
    const { work, signals, end } = held();
    const caller = new AbortController();

    const first = loads.load('a', work, caller.signal);

    loads.abort('a');
    const second = loads.load('a', work);

    caller.abort();

    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    expect(signals[1]?.aborted).toBe(false);
    end();
    await second;
  });

  it('ends the work when told to', () => {
    const loads = new SharedLoads<string>();
    const { work, signals } = held();

    void loads.load('a', work);
    loads.abort('a');
    loads.abort('b');

    expect(signals[0]?.aborted).toBe(true);
  });
});
