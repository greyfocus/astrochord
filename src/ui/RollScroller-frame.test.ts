import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { box, mount } from './roll-fixtures';

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

test('the keyboard focus ring is drawn above all of the drawing', async () => {
  const roll = await mount();

  // Theme.svelte, which sets it, is not rendered here.
  roll.screen.container.style.setProperty('--marker-width', '2px');

  const ring = roll.one('.ring');

  expect(getComputedStyle(ring).outlineStyle).toBe('none');

  await userEvent.tab();

  expect(document.activeElement).toBe(roll.scroller);

  const style = getComputedStyle(ring);

  expect(style.outlineStyle).toBe('double');
  expect(style.outlineWidth).toBe('4px');
  expect(style.outlineOffset).toBe('-4px');
  expect(style.pointerEvents).toBe('none');
  expect(Number(style.zIndex)).toBeGreaterThan(Number(getComputedStyle(roll.one('.top')).zIndex));
  expect(box(ring).toJSON()).toEqual(box(roll.scroller).toJSON());
});

test('names are no smaller than 12px for a small browser text size', async () => {
  document.documentElement.style.fontSize = '14px';

  const roll = await mount();

  for (const element of roll.all('.key, .name, .title')) {
    expect(Number.parseFloat(getComputedStyle(element).fontSize)).toBeGreaterThanOrEqual(12);
  }
});

test('a bar’s title and its first count start at the same inset', async () => {
  const roll = await mount();

  const textLeft = (element: Element) => {
    const range = document.createRange();

    range.selectNodeContents(element);

    return range.getBoundingClientRect().left;
  };

  const title = roll.one('[data-bar="1"] .title');
  const count = roll.one('[data-bar="1"] [data-count="1"] .name');

  expect(textLeft(title)).toBeCloseTo(textLeft(count), 0);
});
