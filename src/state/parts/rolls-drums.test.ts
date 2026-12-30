import { describe, expect, it } from 'vitest';

import { BEAT_GROUPS, BEAT_IDS, sameInventedBar } from '$core/drums';
import type { BeatId } from '$core/drums';
import { seededRandom } from '$core/random';
import { METERS } from '$core/time';

import { DEFAULT_PARTS } from './parts';
import type { DrumPartSettings } from './parts';
import { rollBeat, rollInventedBeat } from './rolls';

const DRAWS_FEW = 100;
const BEAT_DRAWS = 3000;
/** A third, give or take. */
const SHARE = { low: 0.3, high: 0.37 };

const groupOfBeat = (beat: BeatId): string =>
  Object.entries(BEAT_GROUPS).find(([, ids]) => (ids as readonly BeatId[]).includes(beat))?.[0] ??
  'none';

describe('rollBeat', () => {
  const rolls = (beat: BeatId) => {
    const random = seededRandom(1);
    const settings = { ...DEFAULT_PARTS.drums, beat };

    return Array.from({ length: BEAT_DRAWS }, () => rollBeat(settings, random, '4/4'));
  };

  it.each(BEAT_IDS)('never gives %s again', (current) => {
    expect(rolls(current).filter(({ beat }) => beat === current)).toEqual([]);
  });

  it('reaches every other beat', () => {
    expect(new Set(rolls('rock').map(({ beat }) => beat)).size).toBe(BEAT_IDS.length - 1);
  });

  it.each(['rock', 'invent'] as const)('draws each group a third of the time from %s', (beat) => {
    const drawn = rolls(beat).map((rolled) => groupOfBeat(rolled.beat as BeatId));

    for (const group of Object.keys(BEAT_GROUPS)) {
      const share = drawn.filter((each) => each === group).length / BEAT_DRAWS;

      expect(share, group).toBeGreaterThan(SHARE.low);
      expect(share, group).toBeLessThan(SHARE.high);
    }
  });

  it('draws a seed with Invent, and none otherwise', () => {
    for (const rolled of rolls('rock')) {
      expect('seed' in rolled).toBe(rolled.beat === 'invent');
    }
  });
});

describe('rollInventedBeat', () => {
  const invented = { ...DEFAULT_PARTS.drums, beat: 'invent' as const };

  it.each(METERS)('changes the bar in %s, also when random gives 0', (meter) => {
    for (const random of [seededRandom(1), () => 0]) {
      let settings: DrumPartSettings = invented;

      for (let i = 0; i < DRAWS_FEW; i += 1) {
        const next = rollInventedBeat(settings, random, meter);

        expect(sameInventedBar(next.seed as number, settings.seed, meter)).toBe(false);
        expect(next.bent).toEqual([]);
        settings = { ...settings, ...next };
      }
    }
  });
});
