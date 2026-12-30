import { vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { isPitched } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import type { Position } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { C_AND_G } from './app-fixtures';
import Lane from './Lane.svelte';
import type { PartSide } from './reveal.svelte.js';
import { studioOf } from './views-fixtures';

export const studio = studioOf(C_AND_G, { arp: { ...DEFAULT_PARTS.arp, on: true } });
export const empty = studioOf([]);

export function props(part: Part, from = studio) {
  return {
    part,
    bars: from.chords.length,
    sequence: from.sequence,
    meter: from.settings.meter,
    position: null as Position | null,
    on: true,
    notice: null as string | null,
    sound: from.soundOf[part],
    shape: isPitched(part) ? from.parts.shapes[part] : null,
    side: null as PartSide | null,
    hidden: false,
    inert: false,
    onopen: vi.fn(),
    ontoggle: vi.fn(),
    onexpand: vi.fn(),
  };
}

/** A lane in a grid, as the stage holds it: it takes its width from its columns. */
export async function mount(given: ReturnType<typeof props>) {
  const screen = await render(Lane, given);

  screen.container.style.display = 'grid';

  return screen;
}

/** What is hit at a point of a box, as fractions of its width and height. */
export function hit(box: DOMRect, x: number, y: number): Element | null {
  return document.elementFromPoint(box.left + box.width * x, box.top + box.height * y);
}
