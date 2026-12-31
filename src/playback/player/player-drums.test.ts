/**
 * A hit that has begun rings out through every edit and change of tempo, and is silent at once
 * when the loop stops, the drums are switched off or a new loop takes over (ADR 0038).
 */
import { describe, expect, it } from 'vitest';

import type { Part, Sequence } from '$core/arrangement';
import { DEFAULT_DRUMS, DRUMS } from '$core/drums';
import type { BentDrum, DrumSettings } from '$core/drums';
import { level, soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, bpm, seconds, step } from '$core/time';
import {
  Am,
  C,
  FIRST_STEP_AT,
  G,
  Oracle,
  STEP,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
  doubles,
  handLoop,
  loopWithArp,
  mixOf,
  started,
  t,
} from '$playback/fake-engine';
import type { PartsLoop } from '$playback/fake-engine';

import { levelGain } from './channels';
import { NATURAL_SHAPES } from './shapes';

const OTHER_KIT: SoundInfo = { ...TEST_KIT, id: soundId('test-kit-2') };
const bend = (drum: BentDrum['drum'], hits: number, rotate = 0): BentDrum => ({
  drum,
  hits,
  rotate,
});
/** Rock beat with a ride and an open hat on step 1 in place of its closed hats. */
const RINGING: DrumSettings = {
  ...DEFAULT_DRUMS,
  bent: [bend('closed', 0), bend('open', 1), bend('ride', 1)],
};
const loopOf = (options: Partial<PartsLoop> = {}): Sequence =>
  loopWithArp({ degrees: [C, G], arp: null, drums: RINGING, ...options });
const LOOP = loopOf();
const NO_DRUMS = loopWithArp({ degrees: [C, G], arp: null });
const DRUMS_OFF = new Set<Part>(['drums']);

/** The kick, the open hat and the ride of the first step, as `drumRows` has them. */
const FIRST_HITS = ['0.000 36 6.400', '0.000 46 4.000', '0.000 51 6.400'];

/** A loop of the drums playing, ticked up to `steps` steps in, with the clock left there. */
function playingDrums(steps: number, sequence = LOOP) {
  const parts = started([TEST_SOUND, TEST_SOUND_2, TEST_KIT, OTHER_KIT]);

  parts.player.play(sequence, DEFAULT_TEMPO, NO_SWING);
  parts.tickThrough(FIRST_STEP_AT - STEP / 4, t(steps));

  return parts;
}

type Rig = ReturnType<typeof playingDrums>;

const inSteps = (time: number) => ((time - FIRST_STEP_AT) / STEP).toFixed(3);

/** Start, key and end of each hit starting before a step, the times in steps at the first tempo. */
function drumRows({ engine }: Rig, before = 4): readonly string[] {
  return engine.struck
    .filter((n) => n.channel === 'drums' && n.time < t(before) - 1e-6)
    .map((n) => `${inSteps(n.time)} ${String(n.pitch)} ${inSteps(n.end)}`)
    .sort();
}

/** The drums' keys sounding at a time, a hit struck twice given twice. */
const ringing = ({ engine }: Rig, time: number) =>
  engine.struck
    .filter((n) => n.channel === 'drums' && n.time <= time && time < n.end)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);

const EDITS: readonly [string, (rig: Rig) => void][] = [
  [
    'an edit of the chords',
    ({ player }) => {
      player.setSequence(loopOf({ degrees: [Am, G] }), { swing: NO_SWING });
    },
  ],
  [
    'an edit of the drums',
    ({ player }) => {
      player.setSequence(loopOf({ drums: { ...RINGING, beat: 'four-on-the-floor' } }), {
        swing: NO_SWING,
      });
    },
  ],
  [
    'an edit of the loop’s length',
    ({ player }) => {
      player.setSequence(loopOf({ degrees: [C] }), { swing: NO_SWING });
    },
  ],
  [
    'a followed move',
    ({ player }) => {
      player.setSequence(LOOP, { follow: (at) => step(at + 16), swing: NO_SWING });
    },
  ],
  [
    'a change of tempo',
    ({ player }) => {
      player.setTempo(bpm(90));
    },
  ],
  [
    'a change of kit',
    ({ player }) => {
      player.setSequence(loopOf({ drumKit: OTHER_KIT }), { swing: NO_SWING });
    },
  ],
  [
    'a late tick',
    ({ tickAt }) => {
      tickAt(t(3));
    },
  ],
];

describe('what rings', () => {
  it.each(EDITS)('is neither cut nor struck again by %s', (_name, change) => {
    const rig = playingDrums(1);

    rig.at(t(1.5));
    change(rig);
    rig.tickThrough(t(3), t(3));

    expect(drumRows(rig)).toEqual(FIRST_HITS);
    expect(doubles(rig.engine.struck)).toEqual([]);
  });

  it('gives way to the new beat from the next hit on', () => {
    const floor = loopOf({ drums: { ...DEFAULT_DRUMS, beat: 'four-on-the-floor' } });
    const rig = playingDrums(3);

    rig.at(t(3.4));
    rig.player.setSequence(floor, { swing: NO_SWING });
    rig.tickThrough(t(3.4), t(5));

    const keys = rig.engine.struck.filter((n) => n.time > t(3.5)).map((n) => n.pitch);

    expect(keys).toContain(39);
    expect(keys).not.toContain(38);
  });

  it('gets the drums’ level', () => {
    const rig = playingDrums(2);

    rig.player.setLevel('drums', level(40));

    expect(rig.engine.gainAt('drums', seconds(t(2)))).toBeCloseTo(levelGain(level(40)));
    expect(drumRows(rig)).toEqual(FIRST_HITS);
  });

  it('comes once, at its own time and length, between two steps as the tempo changes', () => {
    const shuffle = loopOf({
      drums: {
        ...DEFAULT_DRUMS,
        beat: 'shuffle',
        bent: [bend('closed', 0), bend('open', 1, 2)],
      },
    });
    const rig = playingDrums(2, shuffle);

    rig.at(t(2.4));
    rig.player.setTempo(bpm(60));
    rig.tickThrough(t(2.4), t(2.9));
    rig.player.setSequence(shuffle, { swing: NO_SWING });

    const open = rig.engine.struck.filter((n) => n.pitch === 46);

    expect(open.map((n) => `${inSteps(n.time)} ${inSteps(n.end)}`)).toEqual(['2.667 6.667']);
  });
});

describe('what silences the drums', () => {
  /** At step 3 the ride's note has ended, one cell long, and it rings on. */
  const RIDE = 51;

  it('leaves a ride ringing long after its note', () => {
    expect(ringing(playingDrums(3), t(3))).toContain(RIDE);
  });

  it('is Stop', () => {
    const rig = playingDrums(3);

    rig.player.stop();

    expect(ringing(rig, t(3) + 0.001)).toEqual([]);
  });

  it('is switching the drums off, which leaves the bass ringing', () => {
    const bass = handLoop(32, [0, 16, 40]).events.map((e) => ({ ...e, part: 'bass' as const }));
    const withBass = (loop: Sequence) => ({ ...loop, events: [...bass, ...loop.events] });
    const rig = playingDrums(3, withBass(LOOP));

    rig.player.setSequence(withBass(NO_DRUMS), { off: DRUMS_OFF, swing: NO_SWING });

    expect(ringing(rig, t(3) + 0.001)).toEqual([]);
    expect(rig.engine.soundingAt(seconds(t(3) + 0.001))).toContain(40);
  });

  it('is not the last drum bent to None, until the drums are switched off', () => {
    const none = loopOf({ drums: { ...RINGING, bent: DRUMS.map((drum) => bend(drum, 0)) } });
    const rig = playingDrums(3);

    rig.player.setSequence(none, { off: new Set(), swing: NO_SWING });

    expect(ringing(rig, t(3) + 0.001)).toContain(RIDE);

    rig.player.setSequence(NO_DRUMS, { off: DRUMS_OFF, swing: NO_SWING });

    expect(ringing(rig, t(3) + 0.001)).toEqual([]);
  });

  it('is a new loop, where it starts', () => {
    const rig = playingDrums(2);

    rig.at(t(2.4));
    rig.player.replace(NO_DRUMS, DEFAULT_TEMPO, NO_SWING, mixOf(NATURAL_SHAPES));

    expect(ringing(rig, t(3) - 0.001)).toContain(RIDE);
    expect(ringing(rig, t(3) + 0.001)).toEqual([]);
  });
});

describe('a new loop that waits to start', () => {
  /** Shuffle with a ride between steps 3 and 4: at step 3.4 of the loop it is still to come. */
  const OLD = loopOf({
    drums: { ...DEFAULT_DRUMS, beat: 'shuffle', bent: [bend('ride', 1, 2)] },
  });

  /** `OLD` with a new loop waiting at step 3, the ride of the old one before it. */
  function waiting() {
    const rig = playingDrums(2, OLD);

    rig.at(t(2.4));
    rig.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, mixOf(NATURAL_SHAPES));

    return rig;
  }

  it.each([
    [
      'an edit',
      ({ player }: Rig) => {
        player.setSequence(LOOP, { swing: NO_SWING });
      },
    ],
    [
      'a change of tempo',
      ({ player }: Rig) => {
        player.setTempo(bpm(90));
      },
    ],
  ])('ends the old ride where it starts after %s, its own kick whole', (_name, change) => {
    const rig = waiting();

    rig.at(t(2.5));
    change(rig);
    rig.tickThrough(t(2.5), t(3));

    const old = rig.engine.struck.find((n) => n.pitch === 51 && n.time < t(3) - 1e-6);
    const kick = rig.engine.struck.find((n) => n.pitch === 36 && Math.abs(n.time - t(3)) < 1e-6);

    expect(old?.time).toBeCloseTo(t(8 / 3));
    expect(old?.end).toBeCloseTo(t(3));
    expect(kick?.end).toBeCloseTo(t(3) + 1);
  });

  it('never strikes the old ride once the drums are switched off', () => {
    const rig = waiting();
    const model = new Oracle(OLD);

    model.replace(t(2.4), LOOP, DEFAULT_TEMPO);
    rig.at(t(2.5));
    rig.player.setSequence(NO_DRUMS, { off: DRUMS_OFF, swing: NO_SWING });
    model.edit(t(2.5), NO_DRUMS, { off: DRUMS_OFF });
    rig.tickThrough(t(2.5), t(3));

    expect(rig.engine.struck.filter((n) => n.pitch === 51 && n.time > t(1))).toEqual([]);
    expect(model.pitchesAt(t(2.8), 'drums')).toBe(ringing(rig, t(2.8)).join());
    expect(ringing(rig, t(2.8))).toEqual([]);
  });
});
