/** The level above which sound is held back, in dB below full scale. */
const THRESHOLD_DB = -3;

/** So steep that little gets past the threshold. */
const RATIO = 20;

const KNEE_DB = 0;

/** Fast enough to catch the start of a chord. */
const ATTACK_SECONDS = 0.001;

const RELEASE_SECONDS = 0.1;

/**
 * The node raises its output by itself, by the gain it would take off a full-scale sound, to this
 * power (Web Audio, "computing the makeup gain").
 */
const MAKEUP_EXPONENT = 0.6;

const DECIBEL_BASE = 10;

const DB_PER_DECADE_OF_AMPLITUDE = 20;

/** What the compressor makes of a full-scale sound: the threshold, and the little let past it. */
const FULL_SCALE_OUT_DB = THRESHOLD_DB - THRESHOLD_DB / RATIO;

/** The gain that takes the node's own make-up gain back, so that quiet sound stays as loud. */
const MAKEUP_UNDONE =
  DECIBEL_BASE ** ((MAKEUP_EXPONENT * FULL_SCALE_OUT_DB) / DB_PER_DECADE_OF_AMPLITUDE);

export interface Limiter {
  readonly input: AudioNode;
  dispose(): void;
}

/** Holds what comes through `input` below full scale on its way to `output` (ADR 0027). */
export function createLimiter(context: BaseAudioContext, output: AudioNode): Limiter {
  const compressor = new DynamicsCompressorNode(context, {
    threshold: THRESHOLD_DB,
    knee: KNEE_DB,
    ratio: RATIO,
    attack: ATTACK_SECONDS,
    release: RELEASE_SECONDS,
  });
  const makeup = new GainNode(context, { gain: MAKEUP_UNDONE });

  compressor.connect(makeup).connect(output);

  return {
    input: compressor,
    dispose: () => {
      compressor.disconnect();
      makeup.disconnect();
    },
  };
}
