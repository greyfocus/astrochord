import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VoiceStock } from './voice-stock';
import type { StockedVoice } from './voice-stock';

const SPARES = 12;
const BUILD_INTERVAL_MS = 20;
const NOTES_PER_VOICE = 32;

class FakeVoice implements StockedVoice {
  readonly calls: string[] = [];

  reset(): void {
    this.calls.push('reset');
  }

  dispose(): void {
    this.calls.push('dispose');
  }
}

/** A stock, with every voice it has built, by key. */
function stocked(...keys: string[]) {
  const stock = new VoiceStock<string, FakeVoice>();
  const built = new Map<string, FakeVoice[]>(keys.map((key) => [key, []]));

  const add = (key: string) => {
    stock.add(key, () => {
      const voice = new FakeVoice();

      built.get(key)?.push(voice);

      return voice;
    });
  };

  keys.forEach(add);

  return { stock, add, of: (key: string) => built.get(key) ?? [] };
}

const fill = () => vi.advanceTimersByTime(SPARES * BUILD_INTERVAL_MS * 4);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('taking a voice', () => {
  it('builds one when there is none', () => {
    const { stock, of } = stocked('a');

    expect(stock.take('a')).toBe(of('a')[0]);
  });

  it('takes the one given back last, reset', () => {
    const { stock } = stocked('a');
    const [first, second] = [stock.take('a'), stock.take('a')];

    stock.giveBack('a', first);
    stock.giveBack('a', second);

    expect(second.calls).toEqual(['reset']);
    expect([stock.take('a'), stock.take('a')]).toEqual([second, first]);
  });

  it('takes a used voice before those built ahead', () => {
    const { stock } = stocked('a');
    const used = stock.take('a');

    stock.giveBack('a', used);
    fill();

    expect(stock.take('a')).toBe(used);
  });

  it('refuses an unknown key', () => {
    const { stock } = stocked('a');

    expect(() => stock.take('b')).toThrow('b');
  });
});

describe('building ahead', () => {
  it('builds one voice at a time, up to the spares, then rests', () => {
    const { of } = stocked('a');

    vi.advanceTimersByTime(BUILD_INTERVAL_MS - 1);
    expect(of('a')).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(of('a')).toHaveLength(1);
    vi.advanceTimersByTime(BUILD_INTERVAL_MS);
    expect(of('a')).toHaveLength(2);

    fill();
    expect(of('a')).toHaveLength(SPARES);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('builds for the key with the fewest first', () => {
    const { of } = stocked('a', 'b');

    vi.advanceTimersByTime(BUILD_INTERVAL_MS * 4);

    expect([of('a').length, of('b').length]).toEqual([2, 2]);
  });

  it('starts again once a voice is taken', () => {
    const { stock, of } = stocked('a');

    fill();
    stock.take('a');
    fill();

    expect(of('a')).toHaveLength(SPARES + 1);
  });

  it('keeps the spares of a key that is added again', () => {
    const { add, of } = stocked('a');

    fill();
    add('a');
    fill();

    expect(of('a')).toHaveLength(SPARES);
  });
});

describe('disposing of voices', () => {
  it('disposes of a voice after so many notes', () => {
    const { stock } = stocked('a');
    const voice = stock.take('a');

    for (let note = 1; note < NOTES_PER_VOICE; note += 1) {
      stock.giveBack('a', voice);
      expect(stock.take('a')).toBe(voice);
    }

    expect(voice.calls).not.toContain('dispose');
    stock.giveBack('a', voice);

    expect(voice.calls.at(-1)).toBe('dispose');
    expect(stock.take('a')).not.toBe(voice);
  });

  it('drops the voices of a removed key, those given back later too', () => {
    const { stock, of } = stocked('a', 'b');
    const playing = stock.take('a');

    fill();
    stock.remove('a');
    stock.giveBack('a', playing);
    fill();

    expect(of('a')).toHaveLength(SPARES + 1);
    expect(of('a').every((voice) => voice.calls.join() === 'dispose')).toBe(true);
    expect(of('b').every((voice) => voice.calls.length === 0)).toBe(true);
    expect(() => stock.take('a')).toThrow();
  });

  it('stops building ahead once its only key is removed', () => {
    const { stock, of } = stocked('a');

    vi.advanceTimersByTime(BUILD_INTERVAL_MS);
    stock.remove('a');
    fill();

    expect(of('a')).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('drops everything when disposed of, and builds no more', () => {
    const { stock, add, of } = stocked('a');

    vi.advanceTimersByTime(BUILD_INTERVAL_MS);
    stock.dispose();
    add('a');

    expect(vi.getTimerCount()).toBe(0);
    expect(of('a')).toHaveLength(1);
    expect(of('a')[0]?.calls).toEqual(['dispose']);
  });
});
