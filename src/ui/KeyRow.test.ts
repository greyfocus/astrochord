import { render } from 'vitest-browser-svelte';
import { describe, expect, test } from 'vitest';
import { PITCHED_PARTS } from '$core/arrangement';
import { midi } from '$core/theory';
import KeyRow from './KeyRow.svelte';

const RANGE = { low: midi(24), high: midi(35) };
const WHITE = midi(24);
const UNLIT = midi(26);
const BLACK = midi(25);
const MIN_NON_TEXT_CONTRAST = 3;

/** WCAG 2.2 relative luminance of any CSS colour, as the browser paints it. */
function luminance(colour: string): number {
  const context = document.createElement('canvas').getContext('2d');

  if (context === null) throw new Error('no canvas');

  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);

  const [r = 0, g = 0, b = 0] = [...context.getImageData(0, 0, 1, 1).data].map((byte) => {
    const v = byte / 255;

    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function keysLit(lit: string, pitch = WHITE) {
  const screen = await render(KeyRow, {
    range: RANGE,
    marks: { [pitch]: { lit } },
    label: 'Keys',
  });
  const styleOf = (pitch: number) =>
    getComputedStyle(screen.container.querySelector(`[data-pitch="${String(pitch)}"]`) as Element);

  return { lit: styleOf(pitch), unlit: styleOf(UNLIT) };
}

test.each(PITCHED_PARTS)('a white key lit by the %s stands out from an unlit one', async (part) => {
  const { lit, unlit } = await keysLit(part);
  const [light, dark] = [luminance(unlit.backgroundColor), luminance(lit.backgroundColor)] as const;

  expect(unlit.backgroundColor).not.toBe(lit.backgroundColor);
  expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
});

const HALVES = ['50%', '50%'];
const THIRDS = ['33.3333%', '33.3333%', '66.6667%', '66.6667%'];
const SHARED = [
  ['chords arp', HALVES],
  ['chords bass', HALVES],
  ['arp bass', HALVES],
  ['chords arp bass', THIRDS],
] as const;

describe.each([
  ['white', WHITE],
  ['black', BLACK],
])('a %s key', (_, pitch) => {
  test.each(SHARED)('lit by %s shows each colour in an equal band', async (parts, stops) => {
    const { lit } = await keysLit(parts, pitch);
    const colours = lit.backgroundImage.match(/color\([^)]*\)|rgb\([^)]*\)/g) ?? [];
    const alone = await Promise.all(
      parts.split(' ').map(async (part) => (await keysLit(part, pitch)).lit.backgroundColor),
    );

    expect([...new Set(colours)]).toEqual(alone);
    expect(new Set(alone).size).toBe(alone.length);
    expect(lit.backgroundImage.match(/[\d.]+%/g)).toEqual(stops);
  });
});

describe.each([
  ['white', WHITE],
  ['black', BLACK],
])('a %s key outlined', (_, pitch) => {
  test.each(PITCHED_PARTS)('for the %s is ringed in the colour it lights in', async (part) => {
    const screen = await render(KeyRow, {
      range: RANGE,
      marks: { [pitch]: { outline: part } },
      label: 'Keys',
    });
    const key = screen.container.querySelector(`[data-pitch="${String(pitch)}"]`) as Element;

    // The app's root gives the ring its width; without one no ring is drawn.
    screen.container.style.setProperty('--marker-width', '2px');

    const { outlineStyle, outlineColor } = getComputedStyle(key);
    const { lit } = await keysLit(part, pitch);

    expect([outlineStyle, outlineColor]).toEqual(['solid', lit.backgroundColor]);
  });
});
