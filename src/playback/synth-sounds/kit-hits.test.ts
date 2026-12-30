import { describe, expect, it } from 'vitest';

import { midi } from '$core/theory';
import { seconds } from '$core/time';
import { soundId, velocity } from '$core/sound';
import type { Channel, SoundNote } from '$playback/player';

import { KitHits } from './kit-hits';

function note(time: number, channel: Channel = 'drums'): SoundNote {
  return {
    channel,
    sound: soundId('room-kit'),
    pitch: midi(36),
    velocity: velocity(1),
    time: seconds(time),
    duration: seconds(0.1),
    articulation: 'sustain',
    envelope: { attack: seconds(0.001), decay: seconds(0.3), sustain: 0, release: seconds(0.1) },
  };
}

/** Hits that write down what is done to them. */
function kit() {
  const hits = new KitHits<{ stop(at: number): void; drop(): void }>();
  const log: string[] = [];

  const add = (name: string, time: number, silentAt: number, channel?: Channel) => {
    hits.add(note(time, channel), seconds(silentAt), {
      stop: (at) => log.push(`stop ${name} ${String(at)}`),
      drop: () => log.push(`drop ${name}`),
    });
  };

  return { hits, log, add };
}

describe('KitHits', () => {
  it('stops a hit that rings on past its note', () => {
    const { hits, log, add } = kit();

    add('ride', 0, 1.6);
    hits.releaseAll(seconds(1));

    expect(log).toEqual(['stop ride 1']);
  });

  it('leaves what has died away, and a hit at that very time', () => {
    const { hits, log, add } = kit();

    add('past', 0, 1);
    add('next', 1, 2);
    hits.releaseAll(seconds(1));

    expect(log).toEqual([]);
  });

  it('stops the hits of one channel only', () => {
    const { hits, log, add } = kit();

    add('drums', 0, 1);
    add('preview', 0, 1, 'preview');
    hits.releaseAll(seconds(0.5), 'preview');

    expect(log).toEqual(['stop preview 0.5']);
  });

  it('stops nothing for another hit on the same key', () => {
    const { log, add } = kit();

    add('first', 0, 1);
    add('second', 0.5, 1.5);

    expect(log).toEqual([]);
  });

  it('brings a stop set ahead forward, but never puts it off', () => {
    const { hits, log, add } = kit();

    add('ride', 0, 1.6);
    hits.releaseAll(seconds(1));
    hits.releaseAll(seconds(1.2));
    hits.releaseAll(seconds(0.5));

    expect(log).toEqual(['stop ride 1', 'stop ride 0.5']);
  });

  it('drops the hits not begun by then, and only those', () => {
    const { hits, log, add } = kit();

    add('begun', 0, 1);
    add('there', 0.5, 1.5);
    add('later', 0.8, 1.8);
    hits.cancelFrom(seconds(0.5));
    hits.cancelFrom(seconds(0.5));
    hits.releaseAll(seconds(0.9));

    expect(log).toEqual(['drop there', 'drop later', 'stop begun 0.9']);
  });

  it('forgets a hit that has died away', () => {
    const { hits, log, add } = kit();

    add('done', 0.5, 1);
    hits.prune(seconds(1));
    hits.cancelFrom(seconds(0));

    expect(log).toEqual([]);
  });
});
