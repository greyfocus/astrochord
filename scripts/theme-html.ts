// Writes each page's colours into it at build and dev time, so it has them before the JavaScript
// runs (ADR 0026): the default theme into the app, and the page to print its own (ADR 0033).
import type { Plugin } from 'vite';
import { DEFAULT_THEME, PRINT_PAGE, themePage } from '../src/ui/themes.ts';
import type { PageColours } from '../src/ui/themes.ts';

const ROOT_TAG = '<html';
const EMPTY_THEME_COLOUR = '<meta name="theme-color" content=""';

/** By the path Vite gives it. Only these: Vitest sends its own test page through here too. */
const PAGES: ReadonlyMap<string, PageColours> = new Map([
  ['/index.html', DEFAULT_THEME],
  ['/print.html', PRINT_PAGE],
]);

function fill(html: string, file: string, anchor: string, replacement: string): string {
  if (!html.includes(anchor)) throw new Error(`${file} has no '${anchor}' for the theme`);

  return html.replace(anchor, replacement);
}

/** `file` names the page in the errors. */
export function themeHtml(html: string, page: PageColours, file: string): string {
  const { id, properties, themeColour } = themePage(page);
  const style = properties.map(([name, value]) => `${name}: ${value};`).join(' ');
  const rooted = fill(html, file, ROOT_TAG, `${ROOT_TAG} data-theme="${id}" style="${style}"`);
  const tag = EMPTY_THEME_COLOUR.replace('""', `"${themeColour}"`);

  return fill(rooted, file, EMPTY_THEME_COLOUR, tag);
}

export function themeHtmlPlugin(): Plugin {
  return {
    name: 'astrochord-theme-html',
    transformIndexHtml: (html, { path }) => {
      const page = PAGES.get(path);

      return page === undefined ? html : themeHtml(html, page, path.slice(1));
    },
  };
}
