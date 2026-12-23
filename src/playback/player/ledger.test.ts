import { describe, expect, it } from 'vitest';
import { midi } from '$core/theory';
import { seconds, type Seconds } from '$core/time';
import { soundId, type SoundId } from '$core/sound';
import type { Channel } from './channels';
import { NoteLedger } from './ledger';

const piano = soundId('piano');
const organ = soundId('organ');

interface Of {
  readonly pitch?: number;
  readonly sound?: SoundId;
  readonly channel?: Channel;
}

function entry(handle: string, time: number, end: number, of: Of = {}) {
  const { pitch = 60, sound = piano, channel = 'chords' } = of;

  return {
    channel,
    sound,
    pitch: midi(pitch),
    time: seconds(time),
    end: seconds(end),
    handle,
  };
}

const at = (n: number): Seconds => seconds(n);

describe('NoteLedger.add', () => {
  it('releases a sounding earlier note at the new start', () => {
    const ledger = new NoteLedger<string>();

    expect(ledger.add(entry('a', 0, 4))).toEqual([]);
    expect(ledger.add(entry('b', 2, 6))).toEqual([{ handle: 'a', at: 2 }]);
  });

  it('releases the new note at a later start on the same pitch', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('later', 4, 8));

    expect(ledger.add(entry('tap', 2, 6))).toEqual([{ handle: 'tap', at: 4 }]);
  });

  it('releases nothing when a note starts exactly at the earlier end', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 2));

    expect(ledger.add(entry('b', 2, 4))).toEqual([]);
  });

  it('releases nothing when the later note starts exactly at the new end', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('later', 4, 8));

    expect(ledger.add(entry('b', 2, 4))).toEqual([]);
  });

  it('releases the earlier added note when both start together', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('first', 2, 6));

    expect(ledger.add(entry('second', 2, 6))).toEqual([{ handle: 'first', at: 2 }]);
  });

  it('ignores another pitch, another sound or another channel', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 4));

    expect(ledger.add(entry('b', 2, 6, { pitch: 61 }))).toEqual([]);
    expect(ledger.add(entry('c', 2, 6, { sound: organ }))).toEqual([]);
    expect(ledger.add(entry('d', 2, 6, { channel: 'arp' }))).toEqual([]);
  });

  it('does not report a note that was already released', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 4));
    ledger.add(entry('b', 2, 2.4));

    expect(ledger.releaseAll(at(2.2))).toEqual(['b']);
    expect(ledger.releaseAll(at(2.5))).toEqual([]);
    expect(ledger.add(entry('c', 2.5, 5))).toEqual([]);
  });

  it('keeps an earlier note released after a later one was cancelled', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 4));
    ledger.add(entry('b', 2, 6));
    ledger.cancelFrom(at(2));

    expect(ledger.releaseAll(at(3))).toEqual([]);
  });
});

describe('NoteLedger.cancelFrom', () => {
  it('removes and returns the notes starting at or after the time', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 1, 4, { pitch: 60 }));
    ledger.add(entry('b', 3, 4, { pitch: 61 }));
    ledger.add(entry('c', 5, 6, { pitch: 62 }));

    expect(ledger.cancelFrom(at(3))).toEqual(['b', 'c']);
    expect(ledger.cancelFrom(at(3))).toEqual([]);
    expect(ledger.releaseAll(at(2))).toEqual(['a']);
  });
});

describe('NoteLedger.add with a queued later note', () => {
  it('returns the earlier release and the new note release in order', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 2.5));
    ledger.add(entry('c', 2.5, 5));

    expect(ledger.add(entry('tap', 2, 3.25))).toEqual([
      { handle: 'a', at: 2 },
      { handle: 'tap', at: 2.5 },
    ]);
  });
});

describe('NoteLedger.releaseAll', () => {
  it('leaves a note starting exactly at the time to cancelFrom', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('start', 2, 5));

    expect(ledger.releaseAll(at(2))).toEqual([]);
    expect(ledger.cancelFrom(at(2))).toEqual(['start']);
  });

  it('returns the sounding notes but not future ones', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('now', 1, 4, { pitch: 60 }));
    ledger.add(entry('future', 3, 5, { pitch: 61 }));
    ledger.add(entry('over', 0, 2, { pitch: 62 }));

    expect(ledger.releaseAll(at(2))).toEqual(['now']);
    expect(ledger.releaseAll(at(2))).toEqual([]);
    expect(ledger.cancelFrom(at(3))).toEqual(['future']);
  });
});

describe('NoteLedger.releaseAll with a channel', () => {
  it("returns and ends only that channel's notes", () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('chords', 1, 4, { channel: 'chords' }));
    ledger.add(entry('arp', 1, 4, { channel: 'arp' }));

    expect(ledger.releaseAll(at(2), 'arp')).toEqual(['arp']);
    expect(ledger.releaseAll(at(2), 'arp')).toEqual([]);
    expect(ledger.releaseAll(at(3))).toEqual(['chords']);
  });
});

describe('NoteLedger.releaseAll ahead of the clock', () => {
  it('keeps a note released in the future, so an earlier release still finds it', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 10));

    expect(ledger.releaseAll(at(5))).toEqual(['a']);
    expect(ledger.releaseAll(at(3))).toEqual(['a']);
    expect(ledger.releaseAll(at(4))).toEqual([]);
    expect(ledger.add(entry('b', 3, 6))).toEqual([]);
  });

  it('lets prune drop it once its new end has passed', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('a', 0, 10));
    ledger.releaseAll(at(5));
    ledger.prune(at(5));

    expect(ledger.cancelFrom(at(0))).toEqual([]);
  });
});

describe('NoteLedger.prune', () => {
  it('forgets the notes that have ended', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('old', 0, 2, { pitch: 60 }));
    ledger.add(entry('live', 1, 5, { pitch: 61 }));
    ledger.prune(at(2));

    expect(ledger.cancelFrom(at(0))).toEqual(['live']);
  });
});

describe('NoteLedger.forget', () => {
  it('forgets one sound and keeps the others', () => {
    const ledger = new NoteLedger<string>();

    ledger.add(entry('p', 4, 8, { sound: piano }));
    ledger.add(entry('o', 4, 8, { sound: organ }));
    ledger.forget(piano);

    expect(ledger.add(entry('p2', 0, 6, { sound: piano }))).toEqual([]);
    expect(ledger.cancelFrom(at(0))).toEqual(['o', 'p2']);
  });
});
