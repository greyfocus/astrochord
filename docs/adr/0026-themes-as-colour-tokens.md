# 0026. Themes as colour tokens

- **Date:** 2026-12-21
- **Status:** Proposed

## Context

The theme support spec (`docs/specs/2026-12-21-theme-support.md`) asks
for a system that lets later themes be added without touching
components. Today the colours are CSS custom properties written by hand
in `Theme.svelte`. A component can still write its own colour, a
missing property fails silently (the browser drops the declaration),
and contrast is checked by eye.

## Decision

- **Themes are data in `ui`.** `src/ui/themes.ts` defines
  `ColourToken` (a union of role names), `ThemeId`, and
  `interface ThemeDef { id; name; scheme: 'dark' | 'light'; colours:
  Readonly<Record<ColourToken, string>> }`, and exports `THEMES` and
  `DEFAULT_THEME`. TypeScript makes every theme name every token.
- **One function applies a theme:** `applyTheme(root: HTMLElement,
  theme: ThemeDef)` sets `data-theme`, `color-scheme` and one custom
  property per token (`--surface`, …) on the root element, and the
  `theme-color` meta tag. `src/main.ts` calls it before mounting the
  app, so the first paint has the theme's colours.
- **Components use only tokens.** Any colour value outside
  `themes.ts` is an error, checked by `tests/config/theme-colours.test.ts`
  over `src/` (Svelte style blocks and TypeScript). Mixing tokens with
  `color-mix` is allowed.
- **Non-colour custom properties stay in `Theme.svelte`,** shared by all
  themes.
- **Contrast is tested** for every theme at the levels the spec names.
- **No saved choice yet.** The saved field and the menu row arrive with
  the second theme, as the spec's section 5 describes, so nothing is
  built that has only one value to choose.

## Consequences

- A new theme is one `ThemeDef` added to `THEMES`; the compiler lists
  any token it lacks and the contrast test says if it is hard to read.
- A new colour in a component means a new token, given a value in every
  theme.
- Colours move from CSS into TypeScript, where ADR 0023 does not apply
  to strings, so hex values need no names beyond their token.

## Alternatives considered

- **Keep the custom properties in CSS, one block per
  `[data-theme]`.** No TypeScript, but a theme missing a property would
  go unnoticed, and the contrast test would have to parse CSS.
- **A CSS-in-JS or design-token package.** More than the job needs, and
  a new dependency (ADR 0013).
- **Build the picker and the saved field now.** A choice of one is dead
  code until a second theme exists (ADR 0006, rule 6).
