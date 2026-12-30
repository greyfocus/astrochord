/** Three drum kits worked out as plain samples: plain arithmetic, no Web Audio. */
import type { Drum } from '$core/drums';
import { seededRandom } from '$core/random';

import { HIT_PEAKS, HIT_SECONDS, KIT_SHAPES, NOISE_SEEDS } from './kit-table';
import type { KitId } from './kit-table';
import { hitVoice } from './kit-voices';
import type { HitVoice, Studio } from './kit-voices';

export type { KitId } from './kit-table';

/** Samples worked out between two pauses: about a millisecond's work on a fast machine. */
const RUN_SAMPLES = 1024;

/** A hit comes in and goes out over these, so that neither end clicks. */
const FADE_IN_SECONDS = 0.0006;
const FADE_OUT_SECONDS = 0.02;

function studio(drum: Drum, sampleRate: number): Studio {
  const random = seededRandom(NOISE_SEEDS[drum]);

  return { sampleRate, noise: () => 2 * random() - 1 };
}

/** Calls `each` with one short run of the samples after another, pausing after each. */
function* inRuns(
  samples: Float32Array,
  each: (run: Float32Array, from: number) => void,
): Generator<void, void> {
  for (let from = 0; from < samples.length; from += RUN_SAMPLES) {
    each(samples.subarray(from, from + RUN_SAMPLES), from);

    yield;
  }
}

/** The voice's samples with both ends faded, not yet at their level. */
function* sounded(out: Float32Array, voice: HitVoice, sampleRate: number): Generator<void, number> {
  const last = out.length - 1;
  let top = 0;

  yield* inRuns(out, (run, from) => {
    run.forEach((_, i) => {
      const at = from + i;
      const rise = Math.min(1, at / (FADE_IN_SECONDS * sampleRate));
      const end = Math.min(1, (last - at) / (FADE_OUT_SECONDS * sampleRate));
      const sample = voice(at / sampleRate) * rise * end;

      run[i] = sample;
      top = Math.max(top, Math.abs(sample));
    });
  });

  return top;
}

/**
 * One hit's samples, from its own seeded noise: the same every time. A generator, which pauses
 * after each short run of samples, so that the caller can give the page its turn.
 */
export function* hitSamples(
  kit: KitId,
  drum: Drum,
  sampleRate: number,
): Generator<void, Float32Array<ArrayBuffer>> {
  const out = new Float32Array(Math.ceil(HIT_SECONDS[drum] * sampleRate));
  const voice = hitVoice(KIT_SHAPES[kit], drum, studio(drum, sampleRate));
  const top = yield* sounded(out, voice, sampleRate);
  const gain = HIT_PEAKS[drum] / top;

  yield* inRuns(out, (run) => {
    run.forEach((sample, i) => {
      run[i] = sample * gain;
    });
  });

  return out;
}
