/** Each drum as a sound over time: what a hit is at `t` seconds after it is struck. */
import type { Drum } from '$core/drums';

import { biquad } from './filters';
import type { CymbalShape, KickShape, KitShape, SnareShape } from './kit-table';

/** One sample, asked for in order: the filters remember the ones before. */
export type HitVoice = (t: number) => number;

/** What a voice is made in: the rate of its samples and its own noise, from -1 to 1. */
export interface Studio {
  readonly sampleRate: number;
  readonly noise: () => number;
}

const fall = (t: number, decay: number): number => Math.exp(-t / decay);
const sine = (hz: number, t: number): number => Math.sin(2 * Math.PI * hz * t);

const KICK_CLICK = { hz: 3500, q: 0.7, decay: 0.004 };

function kick(shape: KickShape, { sampleRate, noise }: Studio): HitVoice {
  const { lowHz, fromHz, bend, hold, click, drive } = shape;
  const soften = biquad('lowpass', KICK_CLICK, sampleRate);

  return (t) => {
    const phase = 2 * Math.PI * (lowHz * t + (fromHz - lowHz) * bend * (1 - fall(t, bend)));
    const body = Math.tanh(drive * Math.sin(phase) * fall(t, hold));

    return body + click * soften(noise()) * fall(t, KICK_CLICK.decay);
  };
}

const SNARE = {
  lowCut: { hz: 900, q: 0.7 },
  /** How far over the kit's brightness the noise is cut off. */
  highCutRatio: 1.6,
  highCutQ: 0.7,
  /** The head's tone starts this much of a turn behind, and catches up. */
  sweep: 1.2,
  sweepDecay: 0.012,
  overtone: { ratio: 1.72, level: 0.5 },
  noiseLevel: 1.5,
};

function snare(shape: SnareShape, { sampleRate, noise }: Studio): HitVoice {
  const { toneHz, body, rattle, brightHz, mix } = shape;
  const { lowCut, highCutRatio, highCutQ, sweep, sweepDecay, overtone, noiseLevel } = SNARE;
  const high = biquad('highpass', lowCut, sampleRate);
  const low = biquad('lowpass', { hz: brightHz * highCutRatio, q: highCutQ }, sampleRate);

  return (t) => {
    const head =
      Math.sin(2 * Math.PI * toneHz * t + sweep * (1 - fall(t, sweepDecay))) +
      overtone.level * sine(toneHz * overtone.ratio, t);
    const wires = noiseLevel * low(high(noise()));

    return (1 - mix) * head * fall(t, body) + mix * wires * fall(t, rattle);
  };
}

const CLAP = {
  band: { hz: 1300, q: 1.1 },
  lowCut: { hz: 600, q: 0.7 },
  /** Three quick claps of hands, and then the room. */
  bursts: { first: 0, second: 0.01, third: 0.02 },
  burstSeconds: 0.01,
  burstDecay: 0.004,
  tailAt: 0.03,
};

function clapLevel(t: number, tail: number): number {
  const { bursts, burstSeconds, burstDecay, tailAt } = CLAP;
  let level = t >= tailAt ? fall(t - tailAt, tail) : 0;

  for (const at of Object.values(bursts)) {
    if (t >= at && t < at + burstSeconds) level = Math.max(level, fall(t - at, burstDecay));
  }

  return level;
}

function clap(tail: number, { sampleRate, noise }: Studio): HitVoice {
  const band = biquad('bandpass', CLAP.band, sampleRate);
  const high = biquad('highpass', CLAP.lowCut, sampleRate);

  return (t) => high(band(noise())) * clapLevel(t, tail);
}

const RIM = {
  highHz: 1720,
  low: { hz: 480, level: 0.7 },
  band: { hz: 2400, q: 1.5 },
  noise: { level: 0.8, decay: 0.005 },
};

function rim(decay: number, { sampleRate, noise }: Studio): HitVoice {
  const band = biquad('bandpass', RIM.band, sampleRate);

  return (t) => {
    const wood = sine(RIM.highHz, t) + RIM.low.level * sine(RIM.low.hz, t);
    const tick = RIM.noise.level * band(noise()) * fall(t, RIM.noise.decay);

    return wood * fall(t, decay) + tick;
  };
}

const CYMBAL = {
  /** The squares' pitches against the base, chosen to share no overtones. */
  ratios: {
    first: 1,
    second: 1.342,
    third: 1.2312,
    fourth: 1.6532,
    fifth: 1.9523,
    sixth: 2.1523,
  },
  squareLevel: 0.35,
  firstCutQ: 0.8,
  secondCut: { ratio: 0.8, q: 0.7 },
};

/** The cymbal's colour, ringing for ever: its fall is put on by who plays it. */
function wash(shape: CymbalShape, { sampleRate, noise }: Studio): HitVoice {
  const { baseHz, cutoffHz, metal } = shape;
  const { ratios, squareLevel, firstCutQ, secondCut } = CYMBAL;
  const pitches = Object.values(ratios).map((ratio) => baseHz * ratio);
  const first = biquad('highpass', { hz: cutoffHz, q: firstCutQ }, sampleRate);
  const second = biquad('highpass', { hz: cutoffHz * secondCut.ratio, q: secondCut.q }, sampleRate);

  return (t) => {
    let squares = 0;

    for (const hz of pitches) squares += sine(hz, t) >= 0 ? 1 : -1;

    return second(first(metal * squares * squareLevel + (1 - metal) * noise()));
  };
}

function hat(shape: CymbalShape, studio: Studio): HitVoice {
  const body = wash(shape, studio);

  return (t) => body(t) * fall(t, shape.decay);
}

/** What makes a ride more than a long hat: the ping of the stick and a sharper start. */
const RIDE_PING = { hz: 3150, level: 0.16, decay: 0.09 };
const RIDE_STICK = { level: 0.35, decay: 0.02 };

function ride(shape: CymbalShape, studio: Studio): HitVoice {
  const body = wash(shape, studio);

  return (t) => {
    const sample = body(t);
    const ping = RIDE_PING.level * sine(RIDE_PING.hz, t) * fall(t, RIDE_PING.decay);
    const stick = RIDE_STICK.level * sample * fall(t, RIDE_STICK.decay);

    return sample * fall(t, shape.decay) + ping + stick;
  };
}

const VOICES: Readonly<Record<Drum, (kit: KitShape, studio: Studio) => HitVoice>> = {
  kick: (kit, studio) => kick(kit.kick, studio),
  rim: (kit, studio) => rim(kit.rim, studio),
  snare: (kit, studio) => snare(kit.snare, studio),
  clap: (kit, studio) => clap(kit.clap, studio),
  closed: (kit, studio) => hat(kit.closed, studio),
  open: (kit, studio) => hat(kit.open, studio),
  ride: (kit, studio) => ride(kit.ride, studio),
};

/** One drum of a kit, with the kit's low-pass over it where it has one. */
export function hitVoice(kit: KitShape, drum: Drum, studio: Studio): HitVoice {
  const voice = VOICES[drum](kit, studio);

  if (kit.lid === null) return voice;

  const lid = biquad('lowpass', kit.lid, studio.sampleRate);

  return (t) => lid(voice(t));
}
