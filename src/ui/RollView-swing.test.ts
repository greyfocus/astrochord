// The large roll of a swung loop: its lines, its words and its list.
import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import type { Part } from '$core/arrangement';
import { DEFAULT_PARTS } from '$state/parts';
import { setSwing } from '$state/session';
import { setup } from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { partCells } from './part-cells';
import { Reveal } from './reveal.svelte.js';
import RollView from './RollView.svelte';
import './Theme.svelte';
import { studioOf } from './views-fixtures';

/** C, G, Am and F, one bar each, with the arpeggiator on. */
function props(part: Part) {
  const studio = studioOf([1, 5, 6, 4], { arp: { ...DEFAULT_PARTS.arp, on: true } });
  const conductor = new Conductor(new AudioLink(setup().connectAudio), studio);
  const reveal = new Reveal();

  reveal.openRoll(part, document.body);

  return { part, studio, conductor, reveal, status: 'Sound on.', quiet: true, ontoggle: vi.fn() };
}

/** A part's large roll over C major with a swing of 62%. */
function swungRoll(part: Part, rate: '1/8' | '1/16' | '1/16T', swing: 50 | 62 = 62) {
  const given = props(part);

  given.studio.setArp({ rate });
  given.studio.session = setSwing(given.studio.session, swing);

  return { ...given, cells: partCells(part, given.studio.parts, '4/4') };
}

const ROLL_WORDS = 'Swing 62%: enter these on a straight grid and set the same swing.';

const lineStarts = () => {
  const path = document.querySelector('[data-line="step"]')?.getAttribute('d') ?? '';

  return [...path.matchAll(/M([\d.]+) /g)].map((found) => Number(found[1]));
};

const listed = () => [...document.querySelectorAll('dialog li')].map((li) => li.textContent);

test('a swung roll moves its lines, says so and lists whole steps', async () => {
  const screen = await render(RollView, swungRoll('arp', '1/16'));

  await expect.element(screen.getByText(ROLL_WORDS)).toBeVisible();
  await expect.poll(() => lineStarts().slice(0, 2)).toEqual([1.24, 2]);
  await expect.poll(() => listed()[0]).toBe('Swing 62%.');
  expect(listed()[1]).toContain('C4 at 1.1, half a step; E4 at 1.1.2, half a step');
  expect(listed().join(' ')).not.toContain('1.24');
});

test.each([
  ['eighths', '1/8', 62],
  ['triplets', '1/16T', 62],
  ['no swing', '1/16', 50],
] as const)('a roll with %s keeps its lines and says nothing', async (_, rate, swing) => {
  const screen = await render(RollView, swungRoll('arp', rate, swing));

  await expect.poll(() => listed().length).toBe(4);
  await expect.poll(() => lineStarts().length).toBeGreaterThan(0);
  expect(lineStarts()).not.toContain(1.24);
  expect(screen.container.textContent).not.toContain('Swing');
});

test('the chords’ roll beside a swung arpeggio keeps its lines and says nothing', async () => {
  const screen = await render(RollView, swungRoll('chords', '1/16'));

  await expect.poll(() => listed()[0]).toMatch(/^Bar 1/);
  await expect.poll(() => lineStarts().slice(0, 2)).toEqual([1, 2]);
  expect(screen.container.textContent).not.toContain('Swing');
});
