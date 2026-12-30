/** A colour the page uses, named for its role. Each is the custom property `--<token>`. */
export type ColourToken =
  | 'ink'
  | 'panel'
  | 'surface'
  | 'border'
  | 'text'
  | 'muted'
  | 'accent'
  | 'accent-bg'
  | 'selected'
  | 'tonic'
  | 'subdominant'
  | 'dominant'
  | 'error'
  | 'chord-part'
  | 'arp-part'
  | 'bass-part'
  | 'drums-part'
  | 'white-key'
  | 'key-edge'
  | 'shade'
  | 'pair-stay'
  | 'pair-leave'
  | 'pair-arrive';

export type ThemeId = 'dark';

/** The colours of a page: a theme, or the page to print, which is none (ADR 0033). */
export interface PageColours {
  readonly id: string;
  /** Tells the browser how to draw its own parts, such as form controls. */
  readonly scheme: 'dark' | 'light';
  /** For the `theme-color` tag: the colour of the page's background. */
  readonly themeColour: string;
  readonly colours: Readonly<Record<string, string>>;
}

/** A theme: a value for every colour (ADR 0026). */
export interface ThemeDef extends PageColours {
  readonly id: ThemeId;
  readonly name: string;
  readonly colours: Readonly<Record<ColourToken, string>>;
}

const DARK: ThemeDef = {
  id: 'dark',
  name: 'Dark',
  scheme: 'dark',
  themeColour: '#11131a',
  colours: {
    ink: '#11131a',
    panel: '#171a25',
    surface: '#1c2030',
    border: '#3a4160',
    text: '#e8eaf0',
    muted: '#aab0c0',
    accent: '#8ab4ff',
    'accent-bg': '#2a3a66',
    selected: '#8ab4ff',
    tonic: '#5ec98f',
    subdominant: '#e8c25a',
    dominant: '#f07a7a',
    error: '#f07a7a',
    'chord-part': '#8ab4ff',
    'arp-part': '#f0a8e0',
    'bass-part': '#b0f25c',
    'drums-part': '#ff9a5c',
    'white-key': '#f2f3f7',
    'key-edge': '#5b627e',
    shade: '#000000',
    'pair-stay': '#8a5cf0',
    'pair-leave': '#d4356f',
    'pair-arrive': '#3f7fe0',
  },
};

export const THEMES: readonly ThemeDef[] = [DARK];

export const DEFAULT_THEME: ThemeDef = DARK;

/** Dark on white, for paper and for the screen before it, whatever theme the app has. */
export const PRINT_PAGE: PageColours = {
  id: 'print',
  scheme: 'light',
  themeColour: '#ffffff',
  colours: {
    'print-paper': '#ffffff',
    'print-text': '#11131a',
    'print-muted': '#4a5065',
    'print-black-row': '#e7e9f0',
    'print-bar': '#3a4058',
    'print-count': '#878da3',
    'print-step': '#c3c7d5',
    'print-chords': '#2a56b0',
    'print-arp': '#a3247f',
    'print-bass': '#3c6a00',
    'print-drums': '#a14400',
  },
};

/** What a theme puts on the page: on the root element and in the `theme-color` tag. */
export function themePage({ id, scheme, themeColour, colours }: PageColours) {
  const tokens = Object.entries(colours).map(([token, value]) => [`--${token}`, value] as const);

  return {
    id,
    properties: [['color-scheme', scheme] as const, ...tokens],
    themeColour,
  };
}

/** Writes the colours onto the page's root element, and their background onto the `theme-color` tag. */
export function applyTheme(root: HTMLElement, theme: PageColours): void {
  const { id, properties, themeColour } = themePage(theme);

  root.dataset['theme'] = id;

  for (const [name, value] of properties) {
    root.style.setProperty(name, value);
  }

  root.ownerDocument
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', themeColour);
}
