import { vi } from 'vitest';
import type { Chord } from '$core/harmony';
import type { SoundId } from '$core/sound';
import type { Degree } from '$core/theory';
import type { Parts } from '$state/parts';
import { Actions } from './actions.js';
import { Reveal } from './reveal.svelte.js';
import { C_AND_G, setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import type { Studio } from './studio.svelte.js';
import { studioOf } from './views-fixtures';

/** The palette's diatonic chord on `degree`. */
export function chordOn(studio: Studio, degree: Degree): Chord {
  const found = studio.palette.diatonic.find((c) => c.ref.degree === degree);

  if (found === undefined) throw new Error('no chord');

  return found;
}

/** The pitches of these notes, low to high. */
export const sorted = (notes: readonly { readonly pitch: number }[] | undefined): number[] =>
  (notes ?? []).map((n) => n.pitch).sort((a, b) => a - b);

/** A stopped conductor over C major triads (by default C and G), its actions, and the fake rig. */
export function stopped(degrees: readonly Degree[] = C_AND_G, parts: Partial<Parts> = {}) {
  const s = setup();
  const studio = studioOf(degrees, parts);
  const conductor = new Conductor(new AudioLink(s.connectAudio), studio);

  return { s, studio, conductor, actions: new Actions(studio, conductor, new Reveal()) };
}

/** Makes loading `id` wait, other sounds loading at once; the returned function finishes every wait. */
export function deferLoadOf(s: ReturnType<typeof setup>, id: SoundId): () => void {
  const real = s.engine.load.bind(s.engine);
  const finishers: (() => void)[] = [];

  vi.spyOn(s.engine, 'load').mockImplementation((loading) => {
    if (loading !== id) return real(loading);

    return new Promise((resolve) => {
      finishers.push(() => {
        resolve(real(loading));
      });
    });
  });

  return () => {
    for (const finish of finishers.splice(0)) finish();
  };
}
