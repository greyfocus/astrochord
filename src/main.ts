import { mount } from 'svelte';
import { seededRandom } from '$core/random';
import { seconds } from '$core/time';
import type { ContextControls } from '$playback/audio-session';
import {
  canRunUnheard,
  controlContext,
  createSilentPlayer,
  playSilenceBeside,
  setPlaybackSession,
} from '$playback/audio-session';
import { Player, TICK_INTERVAL_MS, createSteadyTicker, createTickWorker } from '$playback/player';
import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import App from '$ui/App.svelte';
import { BROWSER_KEEPER } from '$ui/keeper';
import type { AudioRig, ConnectAudio } from '$ui/audio-link.svelte.js';
import { DEFAULT_THEME, applyTheme } from '$ui/themes';

/** One for all rigs, made with the page so that it is there by the first Play. */
const tickWorker = createTickWorker();

async function buildRig(context: AudioContext, controls: ContextControls): Promise<AudioRig> {
  const { createSynthEngine } = await import('$playback/synth-sounds');
  const engine = createSynthEngine({ context, output: context.destination });
  const player = new Player({
    engine,
    clock: { now: () => seconds(context.currentTime) },
    ticker: createSteadyTicker(TICK_INTERVAL_MS, tickWorker),
  });

  return {
    player,
    engine,
    ...controls,
  };
}

const connectAudio: ConnectAudio = () => {
  setPlaybackSession(navigator);

  const context = new AudioContext({ latencyHint: 'interactive' });

  // The first resume is not awaited: one that stays pending or fails is retried on the next tap.
  const awake = controlContext(context);
  // Safari on a Mac can leave it running unheard (ADR 0037).
  const controls = canRunUnheard(navigator)
    ? playSilenceBeside(awake, () => createSilentPlayer(context))
    : awake;

  // The next tap starts over with a new context, so one that got no engine is closed.
  return buildRig(context, controls).catch((error: unknown) => {
    controls.close();

    throw error;
  });
};

/** One seed from the browser's entropy: the only randomness the app draws (ADR 0006). */
function freshSeed(): number {
  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));

  return seed;
}

const random = seededRandom(freshSeed());
const target = document.getElementById('app');

if (target === null) {
  throw new Error('Missing #app element');
}

function browserStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// index.html arrives with the default theme (scripts/theme-html.ts); this is where the theme
// that the app runs with takes over, before anything is mounted.
applyTheme(document.documentElement, DEFAULT_THEME);

mount(App, {
  target,
  props: {
    connectAudio,
    store: browserStore(),
    catalogue: SYNTH_CATALOGUE,
    random,
    keeper: BROWSER_KEEPER,
  },
});
