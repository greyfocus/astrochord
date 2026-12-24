import { expect, test } from 'vitest';

import { NEAR, box } from './roll-fixtures';
import { FADE, FAR_APART, SHORT, THREE_OCTAVES, openRoll } from './roll-moves-fixtures';

test('an edge with notes beyond it fades', async () => {
  const roll = await openRoll({ parts: THREE_OCTAVES, ...SHORT });
  const { scroller } = roll;
  const end = scroller.scrollHeight - scroller.clientHeight;

  await roll.scrollTo({ top: end });
  expect(roll.fades()).toEqual(['above']);

  await roll.scrollTo({ top: end / 2 });
  expect(roll.fades()).toEqual(['above', 'below']);

  await roll.scrollTo({ top: 0 });
  expect(roll.fades()).toEqual(['below']);
});

test('no fade when all rows fit', async () => {
  const roll = await openRoll();

  expect(roll.scroller.scrollHeight).toBe(roll.scroller.clientHeight);
  expect(roll.fades()).toEqual([]);
});

test('notes of bars out of view make no fade', async () => {
  const roll = await openRoll({ sequence: FAR_APART, ...SHORT });

  expect(roll.fades()).toEqual([]);

  await roll.scrollTo({ top: 0 });
  expect(roll.fades()).toEqual(['below']);

  await roll.scrollToBar(2);
  expect(roll.fades()).toEqual(['below']);
});

test('a note brought into view is clear of the fades of another bar’s notes', async () => {
  const roll = await openRoll({ sequence: FAR_APART, width: 1280, height: 300 });
  const note = () => box(roll.notesOf(1)[0] as Element);
  const fade = (edge: string) => box(roll.one(`[data-fade="${edge}"]`));

  expect(roll.fades()).toEqual(['above', 'below']);
  expect(note().bottom).toBeLessThanOrEqual(fade('below').top + NEAR);

  await roll.scrollTo({ top: roll.scroller.scrollHeight });
  await roll.rerender({ sequence: { ...FAR_APART } });

  expect(note().top).toBeGreaterThanOrEqual(fade('above').bottom - NEAR);
});

test('the fades take no taps and lie under the ruler and beside the keyboard', async () => {
  const roll = await openRoll({ parts: THREE_OCTAVES, ...SHORT });

  await roll.scrollTo({ top: (roll.scroller.scrollHeight - roll.scroller.clientHeight) / 2 });

  const fades = roll.all('[data-fade]');

  expect(fades).toHaveLength(2);

  for (const fade of fades) {
    const at = box(fade);

    expect(fade.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(fade).pointerEvents).toBe('none');
    expect(getComputedStyle(fade).backgroundImage).toContain('linear-gradient');
    expect(at.height).toBe(FADE);
    expect(at.left).toBeCloseTo(box(roll.one('.key')).right, 0);
    expect(at.right).toBeCloseTo(box(roll.scroller).left + roll.scroller.clientWidth, 0);
    expect(at.top).toBeGreaterThanOrEqual(roll.down().top - NEAR);
    expect(at.bottom).toBeLessThanOrEqual(roll.down().bottom + NEAR);
  }
});
