import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { DEFAULT_THEME, PRINT_PAGE } from '../src/ui/themes.ts';
import { themeHtml, themeHtmlPlugin } from './theme-html.ts';

const page = readFileSync('index.html', 'utf8');

test('writes the theme onto the root element and the theme-color tag', () => {
  const html = themeHtml(page, DEFAULT_THEME, 'index.html');

  expect(html).toContain('<html data-theme="dark" style="color-scheme: dark; --ink: #11131a;');
  expect(html).toContain('<meta name="theme-color" content="#11131a" />');

  for (const [token, value] of Object.entries(DEFAULT_THEME.colours)) {
    expect(html).toContain(`--${token}: ${value};`);
  }
});

test.each([
  ['no root element', '<meta name="theme-color" content="" />'],
  ['no empty theme-color tag', '<html lang="en"></html>'],
])('refuses a page with %s', (_, source) => {
  expect(() => themeHtml(source, DEFAULT_THEME, 'index.html')).toThrow('index.html');
  expect(() => themeHtml(source, PRINT_PAGE, 'print.html')).toThrow('print.html');
});

function transform(html: string, path: string): unknown {
  const hook = themeHtmlPlugin().transformIndexHtml;

  if (typeof hook !== 'function') throw new Error('no transformIndexHtml hook');

  return hook.call({} as ThisParameterType<typeof hook>, html, { path, filename: path });
}

const printPage = readFileSync('print.html', 'utf8');

test('the plugin gives each page its colours and leaves any other alone', () => {
  expect(transform(page, '/index.html')).toBe(themeHtml(page, DEFAULT_THEME, 'index.html'));
  expect(transform(printPage, '/print.html')).toBe(themeHtml(printPage, PRINT_PAGE, 'print.html'));
  expect(transform(printPage, '/print.html')).toContain('--print-paper: #ffffff;');
  expect(transform('<html></html>', '/@fs/tester.html')).toBe('<html></html>');
});

// The page pads nothing for a notch or a home bar, so it must not ask to reach under them.
test('the page to print keeps within the safe area', () => {
  expect(printPage).not.toContain('viewport-fit');
});
