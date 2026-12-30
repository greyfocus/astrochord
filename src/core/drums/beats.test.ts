import { describe, expect, it } from 'vitest';

import { METERS } from '$core/time';
import type { Meter } from '$core/time';

import { BEAT_GROUPS, BEAT_IDS, DRUMS, writtenBar } from '.';
import type { BeatId, Drum, DrumBar, Strength } from '.';

type Written = Exclude<BeatId, 'invent'>;

/** The spec's table (section 4) as it stands there: 4/4, 3/4, then 6/8. */
const SPEC: Readonly<Record<Written, string>> = {
  'four-on-the-floor': `
    Open    ..x. ..x. ..x. ..x.   ..x. ..x. ..x.   ....x. ....x.
    Closed  o..o o..o o..o o..o   o..o o..o o..o   o.o... o.o...
    Clap    .... X... .... X...   .... .... X...   ...... X.....
    Kick    X... X... X... X...   X... X... X...   X..... X.....`,
  'two-step': `
    Open    .... .... .... ..x.
    Closed  ..x. ..xo ..x. .o..   ..x. .ox. ..xo   ..x.x. ..x.xo
    Clap    .... X... .... X...   .... .... X...   ...... X.....
    Kick    X... .... ..x. ....   X... ..x. ....   X..... ....x.`,
  dembow: `
    Closed  x.o. x.o. x.o. x.o.   x.o. x.o. x.o.   x.o.o. x.o.o.
    Snare   ...X ..X. ...X ..X.   ...X ..X. .X..   ...X.. ...X.X
    Kick    X... X... X... X...   X... X... X...   X..... X.....`,
  rock: `
    Closed  x.o. x.o. x.o. x.o.   x.o. x.o. x.o.   x.o.o. x.o.o.
    Snare   .... X... .... X...   .... X... X...   ...... X.....
    Kick    X... .... X.x. ....   X... .... ..x.   X..... ....x.`,
  'half-time': `
    Closed  x.x. x.x. x.x. x.xo   x.x. x.x. x.x.   x...x. ..x...
    Snare   .... .... X... ....   .... .... X...   ...... ..X...
    Kick    X... ..x. .... ..x.   X..x .... ....   X...x. ......`,
  funk: `
    Open    .... .... .... ..x.   .... .... ..x.   ...... ....x.
    Closed  xoxo xoxo xoxo xo..   xoxo xoxo xo..   xoxoxo xoxo..
    Snare   .... X..o .o.. X...   .... X..o .o..   ...... X..o..
    Kick    X.x. .... ..x. .x..   X.x. ...x ....   X..x.. ..x...`,
  breakbeat: `
    Ride    x.x. x.x. x.x. x.x.   x.x. x.x. x.x.   x.x.x. x.x.x.
    Snare   .... X..o .o.. X..o   .... X..o .oX.   ...o.. X..o.X
    Kick    X.x. .... ..xx ....   X.x. .... x...   X.x... ....x.`,
  shuffle: `
    Closed  x.o x.o x.o x.o       x.o x.o x.o      x...o. x...o.
    Snare   ... X.. ... X..       ... X.. X..      ...... X.....
    Kick    X.. ..x X.. ...       X.. ... ..x      X...x. ....x.`,
  'boom-bap': `
    Closed  x.x. x.x. x.x. x.x.   x.x. x.x. x.x.   x.x.x. x.x.x.
    Snare   .... X... .o.. X...   .... .o.. X...   ...... X..o..
    Kick    X... ...x ..x. ....   X... ..xx ....   X....x ..x...`,
  sparse: `
    Closed  o... o... o... o...   o... o... o...   o..... o.....
    Rim     .... x... .... x...   .... .... x...   ...... x.....
    Kick    x... .... ..o. ....   x... .... ....   x..... ......`,
  bossa: `
    Closed  o.o. o.o. o.o. o.o.   o.o. o.o. o.o.   o.o.o. o.o.o.
    Rim     x..x ..x. ..x. .x..   x..x ..x. .x..   x..x.. x...x.
    Kick    x..o x..o x..o x..o   x..o x..o x..o   x....o x....o`,
  'one-drop': `
    Closed  o.x. o.x. o.x. o.x.   o.x. o.x. o.x.   o.x.x. o.x.x.
    Rim     .... .... X... ....   .... .... X...   ...... X.....
    Kick    .... .... X... ....   .... .... X...   ...... X.....`,
  'swing-ride': `
    Ride    x.. X.o x.. X.o       X.. x.o x..      x...o. x...o.
    Closed  ... x.. ... x..       ... x.. ...      ...... x.....
    Kick    o.. o.. o.. o..       o.. ... ...      o..... ......`,
};

const WRITTEN = Object.keys(SPEC) as Written[];

const MARKS: Readonly<Record<Strength, string>> = { loud: 'X', normal: 'x', soft: 'o' };

/** The rows of the spec's table for one meter, spaces left out. */
function specRows(beat: Written, meter: Meter): Partial<Record<string, string>> {
  const lines = SPEC[beat].trim().split('\n');

  return Object.fromEntries(
    lines.flatMap((line) => {
      const [name = '', ...bars] = line.trim().split(/\s{2,}/);
      const bar = bars[METERS.indexOf(meter)];

      return bar === undefined ? [] : [[name.toLowerCase(), bar.replaceAll(' ', '')]];
    }),
  );
}

const marks = (bar: DrumBar, drum: Drum): string =>
  (bar.rows[drum] ?? []).map((strength) => (strength ? MARKS[strength] : '.')).join('');

const rowsOf = (bar: DrumBar): Partial<Record<string, string>> =>
  Object.fromEntries(Object.keys(bar.rows).map((drum) => [drum, marks(bar, drum as Drum)]));

/** Which cells each drum plays, strengths left aside. */
const places = (bar: DrumBar): string =>
  DRUMS.map((drum) => marks(bar, drum).replace(/[Xxo]/g, 'x')).join('|');

const CELLS: Readonly<Record<Meter, readonly number[]>> = {
  '4/4': [16, 12],
  '3/4': [12, 9],
  '6/8': [12],
};

describe('the beats', () => {
  it('stand in their groups, Invent last', () => {
    expect(BEAT_GROUPS).toEqual({
      club: ['four-on-the-floor', 'two-step', 'dembow'],
      band: ['rock', 'half-time', 'funk', 'breakbeat', 'shuffle'],
      'laid-back': ['boom-bap', 'sparse', 'bossa', 'one-drop', 'swing-ride', 'invent'],
    });
    expect(BEAT_IDS).toEqual([...WRITTEN, 'invent']);
  });
});

describe.each(METERS)('the written beats in %s', (meter) => {
  it.each(WRITTEN)('writes %s as the spec does', (beat) => {
    expect(rowsOf(writtenBar(beat, meter))).toEqual(specRows(beat, meter));
  });

  it.each(WRITTEN)('gives all rows of %s the length of its grid', (beat) => {
    const bar = writtenBar(beat, meter);
    const lengths = Object.values(bar.rows).map((row) => row.length);

    expect(CELLS[meter]).toContain(bar.cells);
    expect(new Set(lengths)).toEqual(new Set([bar.cells]));
  });

  it.each(WRITTEN)('never puts an open and a closed hat of %s together', (beat) => {
    const { open = [], closed = [] } = writtenBar(beat, meter).rows;

    expect(open.filter((strength, at) => strength && closed[at])).toEqual([]);
  });

  it('has no two beats alike', () => {
    const drawn = new Set(WRITTEN.map((beat) => places(writtenBar(beat, meter))));

    expect(drawn.size).toBe(WRITTEN.length);
  });
});
