# Theme support

- **Date:** 2026-12-21
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). Adds to
  the UI redesign spec (`2026-12-21-ui-redesign.md`), which keeps "a
  light theme" as a non-goal: this spec builds the system that later
  themes plug into, and still ships only today's dark theme.

## 1. Intent

The page has one dark look, with its colours already kept as custom
properties in `Theme.svelte`. Nothing stops a component from writing a
colour of its own (one does today), nothing checks that every colour a
component needs exists, and nothing says how a second theme would be
added or chosen.

**Goal:** adding a theme later means writing one table of colours and
nothing else: no component changes, no hunt for stray colours, and a
test that tells the author when a colour is missing or too faint to
read.

**Non-goals:** a second theme, a theme picker, following the system's
light or dark setting, themed fonts, spacing or motion. Each comes with
the theme that needs it.

## 2. What a theme is

- **A theme is a name and a full set of colours.** Every colour the page
  uses is a named **colour token** (`surface`, `text`, `muted`,
  `accent`, `selected`, the three function colours, the part colours,
  the keyboard and pair colours, and so on). A theme gives a value to
  every token; a theme that leaves one out does not compile.
- **Tokens are named for their role, not their colour:** `selected`, not
  `blue`; `tonic`, not `green`. A component asks for a role and gets
  whatever the theme says it looks like.
- **A theme says whether it is light or dark,** so the browser draws its
  own parts (scroll bars, form controls) to match, and the phone's
  status bar takes the theme's background colour.
- **Only colours are themed.** Spacing, sizes, radius, type and motion
  stay shared custom properties, as now.
- **Colours a component mixes** from tokens (`color-mix` of a part
  colour and the shade token, for example) stay in the component; they
  follow the theme because their inputs do.

## 3. Today's theme

The current colours become the theme **Dark** (`dark`), the only one
and the default. The page looks exactly as before, apart from one
keyboard border colour that a component writes directly today, which
becomes a token with the same value.

## 4. Checks

- **No stray colours:** a test fails when any source file outside the
  theme table writes a colour (a hex value, a colour function such as
  `rgb()` or `oklch()`, or a named colour such as `black`).
- **Every theme is readable:** a test checks each theme's text and
  muted text against its backgrounds at 4.5 : 1 or more, and the accent,
  selected and function colours against the surface at 3 : 1 or more
  (WCAG 2.2 AA for text and for interface parts).
- **Every theme is complete:** the type system requires every token in
  every theme; a test checks each value is a six-digit hex colour, so
  the contrast check can read it.

## 5. Choosing a theme, later

Not built now, but fixed so the first extra theme only adds it: a
`Theme` row in the menu (☰) lists the themes by name, the choice is
saved with the rest of the state (an older save opens in Dark), and a
theme is applied before the page first draws, so there is no flash of
the wrong colours.

## 6. When

Before the R1 work that adds new colours (the sheet, the panes and the
selected accent), so those are tokens from the start.
