import { afterEach, expect, test } from 'vitest';
import { composing, spaceTogglesPlay } from './shortcuts.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** Whether Space pressed with focus on `markup`'s element would toggle Play. */
function onTarget(markup: string, init: KeyboardEventInit = {}): boolean {
  document.body.innerHTML = markup;

  const target = document.body.querySelector('[data-target]') ?? document.body;
  let result = false;

  const listen = (event: Event) => {
    result = spaceTogglesPlay(event as KeyboardEvent);
  };

  window.addEventListener('keydown', listen);
  target.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, ...init }));
  window.removeEventListener('keydown', listen);

  return result;
}

test.each(['', '<div data-target></div>', '<h2 data-target tabindex="-1">Key</h2>'])(
  'Space toggles Play on %s',
  (markup) => {
    expect(onTarget(markup)).toBe(true);
  },
);

test.each([
  '<button data-target></button>',
  '<button><span data-target></span></button>',
  '<input data-target type="range">',
  '<textarea data-target></textarea>',
  '<select data-target></select>',
  '<a data-target href="#x">x</a>',
  '<details><summary data-target>x</summary></details>',
  '<div data-target contenteditable="true"></div>',
  '<div data-target role="switch"></div>',
  '<div data-target role="slider"></div>',
  '<div data-target role="tab"></div>',
  '<div data-target role="radio"></div>',
  '<div data-target role="checkbox"></div>',
])('leaves Space to %s', (markup) => {
  expect(onTarget(markup)).toBe(false);
});

test.each(['ctrlKey', 'metaKey', 'altKey', 'shiftKey'])('not with %s held', (modifier) => {
  expect(onTarget('', { [modifier]: true })).toBe(false);
});

test('only Space', () => {
  expect(onTarget('', { key: 'Enter' })).toBe(false);
});

test.each([
  [{ isComposing: true }, true],
  [{ keyCode: 229 }, true],
  [{ keyCode: 27 }, false],
])('composing with %o: %s', (init, expected) => {
  expect(composing(new KeyboardEvent('keydown', init))).toBe(expected);
});
