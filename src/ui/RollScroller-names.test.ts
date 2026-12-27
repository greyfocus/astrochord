import { afterEach, describe, expect, test } from 'vitest';
import { F_SHARP, NEAR, box, everyStep, inside, mount, shownIn } from './roll-fixtures';

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

describe('note names', () => {
  /** Each note's name under it, with the box that holds it. */
  const names = (roll: Awaited<ReturnType<typeof mount>>) =>
    roll.all('.slot > .place > .name-box').map((frame) => ({
      frame,
      label: frame.querySelector('.name') as HTMLElement,
    }));

  test('all show whole over the default arpeggio on a phone, past their notes', async () => {
    const roll = await mount({ tonic: F_SHARP });
    const all = names(roll);

    expect(all.length).toBeGreaterThan(0);

    for (const { frame, label } of all) expect(inside(label, frame)).toBe(true);

    const past = all.filter(
      ({ label }) =>
        box(label).width >
        box(label.closest('.slot')?.querySelector('[data-note]') as Element).width,
    );

    expect(past.length).toBeGreaterThan(0);
  });

  /** Each note's name under it beside the one inside it. */
  const pairs = (roll: Awaited<ReturnType<typeof mount>>) =>
    roll.all('.slot').map((slot) => ({
      under: box(slot.querySelector(':scope > .place .name') as Element),
      ink: box(slot.querySelector('[data-note] .name') as Element),
    }));

  const expectOneOnAnother = (roll: Awaited<ReturnType<typeof mount>>) => {
    const all = pairs(roll);

    expect(all.length).toBeGreaterThan(0);

    for (const { under, ink } of all) {
      for (const side of ['left', 'top', 'width', 'height'] as const) {
        expect(Math.abs(ink[side] - under[side])).toBeLessThanOrEqual(NEAR);
      }
    }
  };

  test('are drawn at one place under the note and inside it', async () => {
    expectOneOnAnother(await mount({ tonic: F_SHARP }));
  });

  test('that fit show inside the note as under it', async () => {
    const roll = await mount({ sequence: everyStep(60, 'C') });

    for (const frame of roll.all('.name-box')) {
      expect(shownIn(frame.querySelector('.name') as Element, frame)).toBe(true);
    }

    expectOneOnAnother(roll);
  });

  test.each<[number, string, boolean]>([
    [61, 'C#', false],
    [60, 'C', true],
  ])(
    'with no room after it the name of pitch %s shows only if it fits',
    async (pitch, name, fits) => {
      const roll = await mount({ sequence: everyStep(pitch, name) });

      for (const { frame, label } of names(roll)) expect(shownIn(label, frame)).toBe(fits);
    },
  );

  test('that do not fit are hidden inside the note too', async () => {
    const roll = await mount({ sequence: everyStep(61, 'C#') });
    const inNotes = roll.all('[data-note] .name-box');

    for (const frame of inNotes) {
      expect(shownIn(frame.querySelector('.name') as Element, frame)).toBe(false);
    }

    expect(inNotes).toHaveLength(16);
  });

  test('at 200% text are whole or not shown at all', async () => {
    document.documentElement.style.fontSize = '200%';

    const roll = await mount({ tonic: F_SHARP });

    await expect.poll(() => box(roll.one('.key')).height).toBeGreaterThan(20);

    for (const { frame, label } of names(roll)) {
      if (shownIn(label, frame)) expect(inside(label, frame)).toBe(true);
      else expect(box(label).top).toBeGreaterThanOrEqual(box(frame).bottom - NEAR);
    }
  });
});
