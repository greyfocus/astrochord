// Writes the default theme into index.html at build and dev time, so the page has its colours
// before the JavaScript runs (ADR 0026).
import type { Plugin } from 'vite';
import { DEFAULT_THEME, themePage } from '../src/ui/themes.ts';
import type { ThemeDef } from '../src/ui/themes.ts';

const ROOT_TAG = '<html';
const EMPTY_THEME_COLOUR = '<meta name="theme-color" content=""';

function fill(html: string, anchor: string, replacement: string): string {
  if (!html.includes(anchor)) throw new Error(`index.html has no '${anchor}' for the theme`);

  return html.replace(anchor, replacement);
}

export function themeHtml(html: string, theme: ThemeDef): string {
  const { id, properties, themeColour } = themePage(theme);
  const style = properties.map(([name, value]) => `${name}: ${value};`).join(' ');
  const rooted = fill(html, ROOT_TAG, `${ROOT_TAG} data-theme="${id}" style="${style}"`);

  return fill(rooted, EMPTY_THEME_COLOUR, EMPTY_THEME_COLOUR.replace('""', `"${themeColour}"`));
}

export function themeHtmlPlugin(): Plugin {
  return {
    name: 'astrochord-theme-html',
    // Only the app's page: Vitest sends its own test page through here too.
    transformIndexHtml: (html, { path }) =>
      path === '/index.html' ? themeHtml(html, DEFAULT_THEME) : html,
  };
}
