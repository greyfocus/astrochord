import { vi } from 'vitest';
import type { Part } from '$core/arrangement';
import type { Degree } from '$core/theory';
import type { Parts } from '$state/parts';
import { C_AND_G, setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { controls } from './conductor-fixtures';
import { Conductor } from './conductor.svelte.js';
import { Reveal } from './reveal.svelte.js';
import { studioOf } from './views-fixtures';

/** What a part's sheet is given, on the compact layout. */
export function sheetProps(
  part: Part,
  parts: Partial<Parts> = {},
  degrees: readonly Degree[] = C_AND_G,
) {
  const studio = studioOf(degrees, parts);
  const link = new AudioLink(setup().connectAudio);
  const conductor = new Conductor(link, studio);
  const reveal = new Reveal();

  return {
    part,
    studio,
    conductor,
    reveal,
    ...controls(link, studio, conductor, reveal),
    wide: false,
    onpart: vi.fn(),
  };
}
