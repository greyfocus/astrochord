/**
 * The written beats, as the spec's table writes them: a line to a drum, then one bar each of
 * 4/4, 3/4 and 6/8, parted by at least two spaces. `X` is loud, `x` normal, `o` soft, `.`
 * silent; single spaces part the beats. A line may stop early: the drum is silent from there.
 */
import type { WrittenBeatId } from './beats';

export const BEAT_TABLE: Readonly<Record<WrittenBeatId, string>> = {
  'four-on-the-floor': `
    open    ..x. ..x. ..x. ..x.   ..x. ..x. ..x.   ....x. ....x.
    closed  o..o o..o o..o o..o   o..o o..o o..o   o.o... o.o...
    clap    .... X... .... X...   .... .... X...   ...... X.....
    kick    X... X... X... X...   X... X... X...   X..... X.....
  `,
  'two-step': `
    open    .... .... .... ..x.
    closed  ..x. ..xo ..x. .o..   ..x. .ox. ..xo   ..x.x. ..x.xo
    clap    .... X... .... X...   .... .... X...   ...... X.....
    kick    X... .... ..x. ....   X... ..x. ....   X..... ....x.
  `,
  dembow: `
    closed  x.o. x.o. x.o. x.o.   x.o. x.o. x.o.   x.o.o. x.o.o.
    snare   ...X ..X. ...X ..X.   ...X ..X. .X..   ...X.. ...X.X
    kick    X... X... X... X...   X... X... X...   X..... X.....
  `,
  rock: `
    closed  x.o. x.o. x.o. x.o.   x.o. x.o. x.o.   x.o.o. x.o.o.
    snare   .... X... .... X...   .... X... X...   ...... X.....
    kick    X... .... X.x. ....   X... .... ..x.   X..... ....x.
  `,
  'half-time': `
    closed  x.x. x.x. x.x. x.xo   x.x. x.x. x.x.   x...x. ..x...
    snare   .... .... X... ....   .... .... X...   ...... ..X...
    kick    X... ..x. .... ..x.   X..x .... ....   X...x. ......
  `,
  funk: `
    open    .... .... .... ..x.   .... .... ..x.   ...... ....x.
    closed  xoxo xoxo xoxo xo..   xoxo xoxo xo..   xoxoxo xoxo..
    snare   .... X..o .o.. X...   .... X..o .o..   ...... X..o..
    kick    X.x. .... ..x. .x..   X.x. ...x ....   X..x.. ..x...
  `,
  breakbeat: `
    ride    x.x. x.x. x.x. x.x.   x.x. x.x. x.x.   x.x.x. x.x.x.
    snare   .... X..o .o.. X..o   .... X..o .oX.   ...o.. X..o.X
    kick    X.x. .... ..xx ....   X.x. .... x...   X.x... ....x.
  `,
  shuffle: `
    closed  x.o x.o x.o x.o       x.o x.o x.o      x...o. x...o.
    snare   ... X.. ... X..       ... X.. X..      ...... X.....
    kick    X.. ..x X.. ...       X.. ... ..x      X...x. ....x.
  `,
  'boom-bap': `
    closed  x.x. x.x. x.x. x.x.   x.x. x.x. x.x.   x.x.x. x.x.x.
    snare   .... X... .o.. X...   .... .o.. X...   ...... X..o..
    kick    X... ...x ..x. ....   X... ..xx ....   X....x ..x...
  `,
  sparse: `
    closed  o... o... o... o...   o... o... o...   o..... o.....
    rim     .... x... .... x...   .... .... x...   ...... x.....
    kick    x... .... ..o. ....   x... .... ....   x..... ......
  `,
  bossa: `
    closed  o.o. o.o. o.o. o.o.   o.o. o.o. o.o.   o.o.o. o.o.o.
    rim     x..x ..x. ..x. .x..   x..x ..x. .x..   x..x.. x...x.
    kick    x..o x..o x..o x..o   x..o x..o x..o   x....o x....o
  `,
  'one-drop': `
    closed  o.x. o.x. o.x. o.x.   o.x. o.x. o.x.   o.x.x. o.x.x.
    rim     .... .... X... ....   .... .... X...   ...... X.....
    kick    .... .... X... ....   .... .... X...   ...... X.....
  `,
  'swing-ride': `
    ride    x.. X.o x.. X.o       X.. x.o x..      x...o. x...o.
    closed  ... x.. ... x..       ... x.. ...      ...... x.....
    kick    o.. o.. o.. o..       o.. ... ...      o..... ......
  `,
};
