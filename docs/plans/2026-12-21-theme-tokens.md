# Theme Tokens Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. The task's commit ticks its boxes.

**Goal:** Every colour on the page comes from a typed theme, so a later theme is one table of colours.

**Architecture:** `src/ui/themes.ts` holds the tokens and the Dark theme; `applyTheme` writes them onto the root element from `src/main.ts`; a config test forbids colours anywhere else; a unit test checks contrast (ADR 0026).

**Spec:** `docs/specs/2026-12-21-theme-support.md`. Decision: ADR 0026.

**Branch:** the R1 branch. This plan's task runs after R1's Task 1 and before R1's Task 2, so every colour R1 adds is a token from the start: R1's `--selected` and any sheet or pane colours become `ColourToken`s in `themes.ts` instead of lines in `Theme.svelte`, and the R1 plan's Global Constraints line about custom properties applies to the non-colour ones only.

## Global Constraints

- No new packages. No visible change: the Dark theme's values are today's, and `KeyRow.svelte`'s `#5b627e` becomes the token `key-edge` with that value; its `color-mix(…, black)` uses a new token `shade` (`#000000`).
- Token names are today's custom property names without `--` (`surface`, `text`, `muted`, `accent`, `accent-bg`, `tonic`, `subdominant`, `dominant`, `error`, `chord-part`, `arp-part`, `ink`, `white-key`, `pair-stay`, `pair-leave`, `pair-arrive`, `border`), plus `key-edge` and `shade`. Tokens whose value today is another property (`chord-part: var(--accent)`) get the resolved hex.
- Contrast: `text` and `muted` against `ink` and `surface` at least 4.5; `accent`, `tonic`, `subdominant`, `dominant`, `chord-part`, `arp-part` against `surface` at least 3 (WCAG relative luminance). If a current colour fails, stop and ask the owner rather than change it silently.

## Review Focus

- A colour hidden in a TypeScript string (a component building a style attribute) is caught too.
- The page shows no flash of unstyled colours on load (the theme is applied before `mount`).
- `color-scheme: dark` reaches native controls (the select and range inputs).

---

### Task 1: Theme tokens

**Files:** Create `src/ui/themes.ts`, `themes.test.ts`, `tests/config/theme-colours.test.ts`. Modify `src/ui/Theme.svelte` (colour properties go), `KeyRow.svelte`, `src/main.ts`, `index.html` (a `theme-color` meta tag for `applyTheme` to set), `AGENTS.md` (a Testing line for the colour check).

**Interfaces:**
- Produces: `type ColourToken`, `type ThemeId = 'dark'`, `interface ThemeDef`, `THEMES: readonly ThemeDef[]`, `DEFAULT_THEME: ThemeDef`, `applyTheme(root: HTMLElement, theme: ThemeDef): void`, `contrastRatio(a: string, b: string): number` (exported for the test; used by nothing else, so it may live in the test file instead).

- [x] **Step 1: Write the failing tests:** `applyTheme` on a fresh element sets `data-theme="dark"`, `color-scheme: dark` and `--surface: #1c2030`, and every token as a property; every theme value matches `/^#[0-9a-f]{6}$/`; the contrast pairs above; theme ids are unique. The config test fails on a fixture string with `#fff`, `rgb(0 0 0)`, `oklch(…)` or `color-mix(in srgb, red, var(--x))` and passes on `var(--surface)`, `color-mix(in srgb, var(--a) 70%, var(--shade))` and an id selector such as `#app`; then it scans `src/` and finds nothing outside `themes.ts`.
- [x] **Step 2: Run** `npx vitest run src/ui/themes.test.ts tests/config/theme-colours.test.ts`; they fail.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass, and a screenshot of the page at desktop size matches one taken before the change.
- [x] **Step 5: Commit** `Draw every colour from a typed theme`.
