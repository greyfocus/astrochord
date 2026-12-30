import { describe, expect, it } from 'vitest';

import { stepCount } from '$core/time';
import type { Meter } from '$core/time';

import { hitsOf, writtenBar } from '.';
import type { Drum, DrumBar } from '.';

/** A bar written as the table writes one: x for a hit, . for none. */
function bar(rows: Partial<Record<Drum, string>>): DrumBar {
  const lines = Object.entries(rows);

  return {
    cells: stepCount(lines[0]?.[1].length ?? 0),
    rows: Object.fromEntries(
      lines.map(([drum, line]) => [
        drum,
        Array.from(line).map((mark) => (mark === 'x' ? 'normal' : null)),
      ]),
    ),
  };
}

/** Each open hat's start and length in steps. */
const openHats = (written: DrumBar, meter: Meter) =>
  hitsOf(written, meter)
    .filter((hit) => hit.drum === 'open')
    .map((hit) => [hit.start, hit.length]);

describe('hitsOf', () => {
  it('gives each hit its place, one cell and its strength, from the top down', () => {
    expect(hitsOf(writtenBar('rock', '4/4'), '4/4').slice(0, 3)).toEqual([
      { drum: 'closed', start: 0, length: 1, strength: 'normal' },
      { drum: 'kick', start: 0, length: 1, strength: 'loud' },
      { drum: 'closed', start: 2, length: 1, strength: 'soft' },
    ]);
  });

  it('rings an open hat until the next closed one', () => {
    expect(openHats(bar({ open: 'x...............', closed: '..x.............' }), '4/4')).toEqual([
      [0, 2],
    ]);
  });

  it('rings an open hat until the next open one', () => {
    expect(openHats(bar({ open: 'x..x............' }), '4/4')).toEqual([
      [0, 3],
      [3, 4],
    ]);
  });

  it.each([
    ['4/4', 'x...............', 4],
    ['3/4', 'x...........', 4],
    ['6/8', 'x...........', 6],
    ['4/4', 'x...........', 4],
    ['3/4', 'x........', 4],
  ] as const)(
    'rings an open hat on its own for a beat in %s, written %s',
    (meter, open, length) => {
      expect(openHats(bar({ open }), meter)).toEqual([[0, length]]);
    },
  );

  it('rings an open hat no further than the bar', () => {
    expect(openHats(bar({ open: '...............x' }), '4/4')).toEqual([[15, 1]]);
    expect(openHats(bar({ open: '..............x.' }), '4/4')).toEqual([[14, 2]]);
  });

  it('plays only the open hat where both hats start', () => {
    const hits = hitsOf(bar({ open: 'x...', closed: 'x...' }), '4/4');

    expect(hits.map((hit) => hit.drum)).toEqual(['open']);
  });

  it('cuts no other drum short and lengthens none', () => {
    const hits = hitsOf(bar({ ride: 'x.......', kick: 'x.......' }), '4/4');

    expect(hits.map((hit) => hit.length)).toEqual([2, 2]);
  });

  it('places a triplet exactly', () => {
    const third = hitsOf(writtenBar('shuffle', '4/4'), '4/4').filter(
      (hit) => hit.drum === 'closed',
    )[3];

    expect(third?.start).toBe((5 * 16) / 12);
    expect(third?.length).toBe(16 / 12);
  });
});
