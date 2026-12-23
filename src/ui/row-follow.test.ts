import { describe, expect, test } from 'vitest';

import { RowFollow } from './row-follow.js';
import type { InView } from './row-view.js';

/** A row whose tiles stand where the test says. */
function fakeRow(views: InView[]) {
  const row = {
    views,
    open: false,
    turns: [] as number[],
    view: (index: number): InView => row.views[index] ?? 'none',
    turnTo: (index: number): void => {
      row.turns.push(index);
    },
    bars: () => row.views.length,
    cardOpen: () => row.open,
  };

  return row;
}

/** Playing bar `from`, then `to`, over tiles that stand as given. */
function moved(views: InView[], from: number, to: number, open = false): number[] {
  const row = fakeRow(views);
  const follow = new RowFollow(row);

  follow.barChanged(from);
  row.turns.length = 0;
  row.open = open;
  follow.barChanged(to);

  return row.turns;
}

describe('a turn is wanted', () => {
  test.each<[string, InView[], number]>([
    ['the new tile is out of view', ['whole', 'none'], 1],
    ['the new tile is in view in part', ['whole', 'part'], 1],
    ['the last tile was in view in part', ['part', 'none'], 1],
  ])('when %s', (_, views, to) => {
    expect(moved(views, 0, to)).toEqual([to]);
  });

  test.each<[string, InView[], boolean]>([
    ['a chord card is open', ['whole', 'none'], true],
    ['the chord that just played is out of view', ['none', 'none'], false],
    ['the new tile is whole', ['whole', 'whole'], false],
  ])('not when %s', (_, views, open) => {
    expect(moved(views, 0, 1, open)).toEqual([]);
  });

  test('on Play, whatever was in view before', () => {
    const row = fakeRow(['none', 'none']);

    new RowFollow(row).barChanged(0);
    expect(row.turns).toEqual([0]);
  });

  test('not on Stop', () => {
    const row = fakeRow(['whole', 'none']);
    const follow = new RowFollow(row);

    follow.barChanged(0);
    row.turns.length = 0;
    follow.barChanged(null);
    expect(row.turns).toEqual([]);
  });

  test('with the last tile standing in for a bar that has none', () => {
    const row = fakeRow(['none', 'none', 'whole']);
    const follow = new RowFollow(row);

    follow.barChanged(2);
    row.views = ['none', 'whole'];
    row.turns.length = 0;
    follow.barChanged(0);
    expect(row.turns).toEqual([0]);
  });
});

/** A follower held while playing bar `bar`, over these tiles. */
function heldAt(bar: number | null, views: InView[]) {
  const row = fakeRow(views);
  const follow = new RowFollow(row);

  follow.barChanged(bar);
  row.turns.length = 0;
  follow.hold();

  return { row, follow };
}

const ALL_WHOLE_TO_5: InView[] = ['whole', 'whole', 'whole', 'whole', 'whole', 'whole', 'none'];

describe('a row that is held', () => {
  test('turns on release, when a bar line passed', () => {
    const { row, follow } = heldAt(0, ['whole', 'none']);

    follow.barChanged(1);
    expect(row.turns).toEqual([]);
    follow.release();
    expect(row.turns).toEqual([1]);
    follow.release();
    expect(row.turns).toEqual([1]);
  });

  test('over two bar lines, goes by the first one’s chord, to the one playing now', () => {
    const { row, follow } = heldAt(5, [...ALL_WHOLE_TO_5, 'none']);

    follow.barChanged(6);
    follow.barChanged(7);
    follow.release();
    expect(row.turns).toEqual([7]);
  });

  test('does nothing when the bar line wanted no turn', () => {
    const { row, follow } = heldAt(0, ['whole', 'whole']);

    follow.barChanged(1);
    row.views = ['whole', 'none'];
    follow.release();
    expect(row.turns).toEqual([]);
  });

  test('does nothing when scrolled away meanwhile', () => {
    const { row, follow } = heldAt(0, ['whole', 'none']);

    follow.barChanged(1);
    row.views = ['none', 'none'];
    follow.release();
    expect(row.turns).toEqual([]);
  });

  test('from before Play, shows the chord playing on release', () => {
    const { row, follow } = heldAt(null, ['none', 'none']);

    follow.barChanged(0);
    follow.release();
    expect(row.turns).toEqual([0]);
  });

  test('forgets the turn when the loop stops', () => {
    const { row, follow } = heldAt(0, ['whole', 'none']);

    follow.barChanged(1);
    follow.barChanged(null);
    follow.release();
    expect(row.turns).toEqual([]);
  });

  test('does nothing when a card opened meanwhile', () => {
    const { row, follow } = heldAt(0, ['whole', 'none']);

    follow.barChanged(1);
    row.open = true;
    follow.release();
    expect(row.turns).toEqual([]);
  });
});
