import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_THEME, PRINT_PAGE, THEMES, applyTheme } from './themes.js';
import type { ColourToken, ThemeDef } from './themes.js';

const MIN_TEXT_CONTRAST = 4.5;
const MIN_NON_TEXT_CONTRAST = 3;
const TEXT_TOKENS: readonly ColourToken[] = ['text', 'muted'];
const TEXT_BACKGROUNDS: readonly ColourToken[] = ['ink', 'panel', 'surface', 'accent-bg'];
const MARK_BACKGROUNDS: readonly ColourToken[] = ['ink', 'panel', 'surface'];
const MARK_TOKENS: readonly ColourToken[] = [
  'accent',
  'selected',
  'tonic',
  'subdominant',
  'dominant',
  'chord-part',
  'arp-part',
  'bass-part',
  'drums-part',
];

/** WCAG 2.2 relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255;

    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];

  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function themeColorMeta(): HTMLMetaElement {
  const meta = document.createElement('meta');

  meta.name = 'theme-color';
  document.head.append(meta);

  return meta;
}

beforeEach(() => {
  document.querySelector('meta[name="theme-color"]')?.remove();
});

test('theme ids are unique, and the default theme is Dark', () => {
  const ids = THEMES.map((theme) => theme.id);

  expect(new Set(ids).size).toBe(ids.length);
  expect(DEFAULT_THEME).toMatchObject({ id: 'dark', name: 'Dark', scheme: 'dark' });
  expect(THEMES).toContain(DEFAULT_THEME);
});

test('applying a theme writes it onto the root element', () => {
  const root = document.createElement('div');
  const meta = themeColorMeta();

  applyTheme(root, DEFAULT_THEME);

  expect(root.dataset['theme']).toBe('dark');
  expect(root.style.colorScheme).toBe('dark');
  expect(root.style.getPropertyValue('--surface')).toBe('#1c2030');

  for (const [token, value] of Object.entries(DEFAULT_THEME.colours)) {
    expect(root.style.getPropertyValue(`--${token}`)).toBe(value);
  }

  expect(meta.content).toBe(DEFAULT_THEME.colours.ink);
});

test('applying a theme to a page without a theme-color tag still sets the colours', () => {
  const root = document.createElement('div');

  applyTheme(root, DEFAULT_THEME);

  expect(root.style.getPropertyValue('--ink')).toBe(DEFAULT_THEME.colours.ink);
});

function faintPairs(theme: ThemeDef): string[] {
  const pairs = [
    // The word on the Play button.
    { front: 'ink' as const, back: 'accent' as const, min: MIN_TEXT_CONTRAST },
    ...TEXT_TOKENS.flatMap((front) =>
      TEXT_BACKGROUNDS.map((back) => ({ front, back, min: MIN_TEXT_CONTRAST })),
    ),
    ...MARK_TOKENS.flatMap((front) =>
      MARK_BACKGROUNDS.map((back) => ({ front, back, min: MIN_NON_TEXT_CONTRAST })),
    ),
  ];

  return pairs
    .filter((p) => contrastRatio(theme.colours[p.front], theme.colours[p.back]) < p.min)
    .map((p) => `${p.front} on ${p.back}`);
}

test("a theme's colour for the browser is its ink", () => {
  for (const theme of THEMES) expect(theme.themeColour).toBe(theme.colours.ink);
});

test('the page to print is no theme, and is light on its paper', () => {
  expect(PRINT_PAGE).toMatchObject({ id: 'print', scheme: 'light' });
  expect(THEMES.map((theme) => theme.id)).not.toContain(PRINT_PAGE.id);
  expect(PRINT_PAGE.themeColour).toBe(PRINT_PAGE.colours['print-paper']);

  for (const value of Object.values(PRINT_PAGE.colours)) {
    expect(value).toMatch(/^#[0-9a-f]{6}$/);
  }
});

test.each(['print-paper', 'print-black-row'])('the page to print is readable on %s', (back) => {
  const on = (front: string) =>
    contrastRatio(PRINT_PAGE.colours[front] ?? '', PRINT_PAGE.colours[back] ?? '');

  for (const front of ['print-text', 'print-muted']) {
    expect(on(front), front).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  }

  for (const front of ['print-chords', 'print-arp', 'print-bass', 'print-drums']) {
    expect(on(front), front).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
  }
});

test('the contrast measure spans 1 to 21', () => {
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
  expect(contrastRatio('#1c2030', '#1c2030')).toBe(1);
});

test.each(THEMES)('$name: what is selected takes the one accent', (theme) => {
  expect(theme.colours.selected).toBe(theme.colours.accent);
});

test.each(THEMES)('$name: every colour is six hex digits', (theme) => {
  for (const value of Object.values(theme.colours)) {
    expect(value).toMatch(/^#[0-9a-f]{6}$/);
  }
});

test.each(THEMES)('$name: text and marks are readable', (theme) => {
  expect(faintPairs(theme)).toEqual([]);
});
