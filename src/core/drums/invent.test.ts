import { describe, expect, it } from 'vitest';

import { euclid } from '$core/arpeggio';
import { seededRandom } from '$core/random';
import { METERS, beatLength, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { BEAT_IDS, DRUMS, inventedBar, sameInventedBar, writtenBar } from '.';
import type { Drum, DrumBar, Strength } from '.';
import { drawBar } from './invent';

const SEEDS = 1000;
/** How far a share of the seeds may stray from the chance that draws it. */
const LEEWAY = 0.05;

/** The cells, from 0, a drum plays in, of one strength or of any. */
const cellsOf = (bar: DrumBar, drum: Drum, strength?: Strength): number[] =>
  (bar.rows[drum] ?? []).flatMap((played, at) =>
    played !== null && (strength === undefined || played === strength) ? [at] : [],
  );

/** The backbeat's drum: the one with a loud hit that is not the kick. */
const backbeatDrum = (bar: DrumBar): Drum =>
  (['snare', 'clap', 'rim'] as const).find((drum) => cellsOf(bar, drum, 'loud').length > 0) ??
  'kick';

const backbeat = (bar: DrumBar): string => cellsOf(bar, backbeatDrum(bar), 'loud').join();

const hatDrum = (bar: DrumBar): Drum => (bar.rows.ride ? 'ride' : 'closed');

/** The eighths off the beat, from 0: the spec's steps 3, 7, 11 and 15, or 3, 5, 9 and 11. */
const OFF_BEATS: Readonly<Record<Meter, readonly number[]>> = {
  '4/4': [2, 6, 10, 14],
  '3/4': [2, 6, 10],
  '6/8': [2, 4, 8, 10],
};

/** Each rhythm the hats may play, by name, as the cells it strikes. */
function hatRhythms(meter: Meter): ReadonlyMap<string, readonly number[]> {
  const steps = stepsPerBar(meter);
  const cells = Array.from({ length: steps }, (_, at) => at);
  const counts = steps === 16 ? [5, 7, 9, 11] : [5, 7];

  return new Map([
    ['eighths', cells.filter((at) => at % 2 === 0)],
    ['sixteenths', cells],
    ['off beats', OFF_BEATS[meter]],
    ...counts.map((hits): [string, number[]] => {
      const struck = euclid(hits, steps, 0);

      return [`${String(hits)} hits`, cells.filter((at) => struck[at])];
    }),
  ]);
}

/** The name of the rhythm the hats play; a closed hat may have given way to the open one. */
function hatKind(bar: DrumBar, meter: Meter): string | undefined {
  const played = cellsOf(bar, hatDrum(bar)).join();
  const gaveWay = hatDrum(bar) === 'closed' ? cellsOf(bar, 'open') : [];

  return [...hatRhythms(meter)].find(
    ([, cells]) => cells.filter((at) => !gaveWay.includes(at)).join() === played,
  )?.[0];
}

const count = <T>(items: readonly T[], test: (item: T) => boolean): number =>
  items.filter(test).length;

const near = (share: number, chance: number): void => {
  expect(share).toBeGreaterThan(chance - LEEWAY);
  expect(share).toBeLessThan(chance + LEEWAY);
};

describe.each(METERS)('Invent in %s', (meter) => {
  const bars = Array.from({ length: SEEDS }, (_, seed) => inventedBar(seed, meter));
  const cells = stepsPerBar(meter);
  const beat = beatLength(meter);

  /** The seeds whose bar breaks the rule. */
  const breaking = (rule: (bar: DrumBar) => boolean): number[] =>
    bars.flatMap((bar, seed) => (rule(bar) ? [] : [seed]));

  const share = (test: (bar: DrumBar) => boolean): number => count(bars, test) / SEEDS;

  it('has one cell to a step', () => {
    expect(breaking((bar) => bar.cells === cells)).toEqual([]);
  });

  it('kicks loud on step 1 and one to three times more, normal', () => {
    expect(
      breaking((bar) => {
        const more = cellsOf(bar, 'kick', 'normal').length;

        return (
          cellsOf(bar, 'kick', 'loud').join() === '0' &&
          cellsOf(bar, 'kick', 'soft').length === 0 &&
          more >= 1 &&
          more <= 3
        );
      }),
    ).toEqual([]);

    for (const more of [1, 2, 3]) {
      near(
        share((bar) => cellsOf(bar, 'kick', 'normal').length === more),
        1 / 3,
      );
    }
  });

  it('never kicks on the backbeat or next to another kick, round the bar line too', () => {
    expect(
      breaking((bar) => {
        const kicks = cellsOf(bar, 'kick');
        const back = cellsOf(bar, backbeatDrum(bar), 'loud');

        return kicks.every((at) => !back.includes(at) && !kicks.includes((at + 1) % cells));
      }),
    ).toEqual([]);
  });

  it('kicks on eighths more often than between them', () => {
    const later = bars.flatMap((bar) => cellsOf(bar, 'kick', 'normal'));

    expect(count(later, (at) => at % 2 === 0)).toBeGreaterThan(count(later, (at) => at % 2 === 1));
    expect(count(later, (at) => at % 2 === 1)).toBeGreaterThan(0);
  });

  it('plays a loud backbeat in its places', () => {
    const allowed = { '4/4': ['4,12', '8'], '3/4': ['8'], '6/8': ['6'] }[meter];

    expect(new Set(bars.map(backbeat))).toEqual(new Set(allowed));

    if (meter === '4/4')
      near(
        share((bar) => backbeat(bar) === '8'),
        0.25,
      );
  });

  it('gives the backbeat to the snare half the time, else the clap or the rim', () => {
    near(
      share((bar) => backbeatDrum(bar) === 'snare'),
      0.5,
    );
    near(
      share((bar) => backbeatDrum(bar) === 'clap'),
      0.25,
    );
    near(
      share((bar) => backbeatDrum(bar) === 'rim'),
      0.25,
    );
    expect(
      breaking((bar) => count(['snare', 'clap', 'rim'] as const, (d) => !!bar.rows[d]) === 1),
    ).toEqual([]);
  });

  it('hits a clap or rim backbeat loud only', () => {
    expect(
      breaking((bar) =>
        (['clap', 'rim'] as const).every(
          (drum) => cellsOf(bar, drum).length === cellsOf(bar, drum, 'loud').length,
        ),
      ),
    ).toEqual([]);
  });

  it('adds up to two soft snares, on even steps without a kick, under a snare only', () => {
    expect(
      breaking((bar) => {
        const soft = cellsOf(bar, 'snare', 'soft');

        return (
          soft.length <= 2 &&
          (soft.length === 0 || backbeatDrum(bar) === 'snare') &&
          soft.every((at) => at % 2 === 1 && !cellsOf(bar, 'kick').includes(at)) &&
          cellsOf(bar, 'snare', 'normal').length === 0
        );
      }),
    ).toEqual([]);
    expect(new Set(bars.map((bar) => cellsOf(bar, 'snare', 'soft').length))).toEqual(
      new Set([0, 1, 2]),
    );
  });

  it('plays the hats in one of the rhythms, on the closed hat or the ride', () => {
    expect(breaking((bar) => hatKind(bar, meter) !== undefined)).toEqual([]);
    expect(breaking((bar) => !(bar.rows.ride && bar.rows.closed))).toEqual([]);
    expect(new Set(bars.map((bar) => hatKind(bar, meter)))).toEqual(
      new Set(hatRhythms(meter).keys()),
    );
    near(
      share((bar) => hatDrum(bar) === 'ride'),
      0.2,
    );
  });

  it('plays the hats normal on a beat and soft off it, or all normal when none is on one', () => {
    expect(
      breaking((bar) => {
        const drum = hatDrum(bar);
        const offOnly = hatKind(bar, meter) === 'off beats';

        return cellsOf(bar, drum).every(
          (at) => bar.rows[drum]?.[at] === (offOnly || at % beat === 0 ? 'normal' : 'soft'),
        );
      }),
    ).toEqual([]);
  });

  it('opens a hat half the time, once, normal, on an eighth off the beat', () => {
    near(
      share((bar) => !!bar.rows.open),
      0.5,
    );
    expect(
      breaking((bar) => {
        const open = cellsOf(bar, 'open');

        return (
          open.length === cellsOf(bar, 'open', 'normal').length &&
          open.length <= 1 &&
          open.every((at) => OFF_BEATS[meter].includes(at))
        );
      }),
    ).toEqual([]);
  });

  it('never closes a hat where one opens, while the ride plays on', () => {
    expect(
      breaking((bar) => cellsOf(bar, 'open').every((at) => !cellsOf(bar, 'closed').includes(at))),
    ).toEqual([]);
    expect(
      bars.some((bar) => cellsOf(bar, 'open').some((at) => cellsOf(bar, 'ride').includes(at))),
    ).toBe(true);
  });

  it('is none of the written beats, even with strengths left aside', () => {
    const written = BEAT_IDS.flatMap((id) => (id === 'invent' ? [] : [writtenBar(id, meter)]));
    const taken = new Set(written.map((bar) => `${String(bar.cells)} ${struck(bar)}`));

    expect(breaking((bar) => !taken.has(`${String(bar.cells)} ${struck(bar)}`))).toEqual([]);
  });

  it('gives the same bar for the same seed, and many for many seeds', () => {
    expect(inventedBar(7, meter)).toEqual(bars[7]);
    expect(sameInventedBar(7, 7, meter)).toBe(true);
    expect(sameInventedBar(7, 8, meter)).toBe(false);
    expect(new Set(bars.map((bar) => JSON.stringify(bar))).size).toBeGreaterThan(SEEDS * 0.9);
  });
});

describe('a draw that strikes where a written beat does', () => {
  /** A seed whose first draw strikes as the Rock beat does. */
  const ROCK_FIRST = 1257;

  it('is drawn again', () => {
    const rock = writtenBar('rock', '4/4');

    expect(struck(drawBar(seededRandom(ROCK_FIRST), '4/4'))).toBe(struck(rock));
    expect(struck(inventedBar(ROCK_FIRST, '4/4'))).not.toBe(struck(rock));
  });
});

/** Which drum plays in which cell, strengths left aside. */
function struck(bar: DrumBar): string {
  return DRUMS.map((drum) => (bar.rows[drum] ?? []).map(Boolean).join()).join('|');
}
