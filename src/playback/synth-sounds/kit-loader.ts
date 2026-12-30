/** Getting a kit ready in pieces, so that the page keeps scheduling and drawing meanwhile. */
import { DRUMS } from '$core/drums';
import type { Drum } from '$core/drums';

import { hitSamples } from './kits';
import type { KitId } from './kits';

export function loadingAborted(): DOMException {
  return new DOMException('Loading was aborted', 'AbortError');
}

/**
 * Gives the page its turn, by a message: the sound tests fake the timers, and browsers slow them
 * in a hidden tab.
 */
export function pageTurn(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();

    port1.onmessage = () => {
      port1.close();
      resolve();
    };

    port2.postMessage(null);
  });
}

interface Pace {
  readonly rest: () => Promise<void>;
  readonly signal?: AbortSignal;
}

async function restUnlessAborted({ rest, signal }: Pace): Promise<void> {
  await rest();

  if (signal?.aborted) throw loadingAborted();
}

/** Runs a kit's seven generators, calling `rest` at each pause. Rejects once `signal` is aborted. */
export async function kitSamples(
  kit: KitId,
  sampleRate: number,
  pace: Pace,
): Promise<Readonly<Record<Drum, Float32Array<ArrayBuffer>>>> {
  const made: Partial<Record<Drum, Float32Array<ArrayBuffer>>> = {};

  for (const drum of DRUMS) {
    const run = hitSamples(kit, drum, sampleRate);
    let step = run.next();

    while (!step.done) {
      await restUnlessAborted(pace);
      step = run.next();
    }

    made[drum] = step.value;
  }

  return made as Record<Drum, Float32Array<ArrayBuffer>>;
}

interface UnderWay {
  readonly done: Promise<void>;
  readonly stop: AbortController;
  /** The callers who still want it. */
  waiting: number;
}

/**
 * Loads under way, one for each key however many ask. A caller who aborts leaves it; the work
 * ends when the last one has left.
 */
export class SharedLoads<K> {
  private readonly under = new Map<K, UnderWay>();

  load(key: K, work: (signal: AbortSignal) => Promise<void>, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.reject(loadingAborted());

    const load = this.under.get(key) ?? this.start(key, work);

    load.waiting += 1;

    return signal === undefined ? load.done : this.unlessLeft(key, load, signal);
  }

  /** Ends the work under way for `key`; nothing when there is none. */
  abort(key: K): void {
    const load = this.under.get(key);

    if (load !== undefined) this.end(key, load);
  }

  /** Ends this load, which may be one that a later load of the key has followed. */
  private end(key: K, load: UnderWay): void {
    load.stop.abort();

    if (this.under.get(key) === load) this.under.delete(key);
  }

  private start(key: K, work: (signal: AbortSignal) => Promise<void>): UnderWay {
    const stop = new AbortController();
    const done = work(stop.signal).finally(() => {
      if (this.under.get(key)?.stop === stop) this.under.delete(key);
    });
    const load = { done, stop, waiting: 0 };

    this.under.set(key, load);

    return load;
  }

  private unlessLeft(key: K, load: UnderWay, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const leave = () => {
        load.waiting -= 1;

        if (load.waiting === 0) this.end(key, load);

        reject(loadingAborted());
      };

      signal.addEventListener('abort', leave, { once: true });
      void load.done.then(resolve, reject).finally(() => {
        signal.removeEventListener('abort', leave);
      });
    });
  }
}
