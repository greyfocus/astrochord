# Astrochord: rules for AI agents

Astrochord is a browser-only toy for finding chord progressions and ways of playing them, for hobby producers with little music theory. Design: [docs/specs/2026-12-13-astrochord-v1-design.md](docs/specs/2026-12-13-astrochord-v1-design.md). Decisions: `docs/adr/`.

These rules apply to every agent (ADR 0016). Rules a tool can check are enforced by npm scripts, the Git hook and CI (ADR 0008); the rest are checked in review. When a script, hook, CI job, lint rule or ADR changes a rule, update this file in the same commit (ADR 0001, 0016). Other agents' instruction files are added only if needed, and only point to `AGENTS.md`. `.claude/` only holds an optional convenience for Claude Code: a PostToolUse hook that runs `eslint --fix` and Prettier on the `.ts`, `.js` and `.svelte` files Claude edits (Prettier alone on JSON, Markdown, CSS, HTML and YAML) and reports lint errors that remain. No rule depends on it.

## Workflow (ADR 0014)

Every piece of work goes through seven phases in order: design (spec in `docs/specs/`), plan (in `docs/plans/`), plan review, implementation task by task, task review, branch review, pull request (reviewed and merged by the owner). Each review is done by a fresh reviewer, not the author, and states what is **missing** as well as what is wrong. Task review checks spec compliance first, then code quality; findings go back to the implementer and are re-reviewed until clean. Branch review looks especially for pieces missing between tasks. The planner is the main session.

Roles, each with a model tier: planner (strongest reasoning model, medium effort), implementer (fast coding model, medium), reviewer (strongest reasoning model, high). An agent that cannot run subagents does the phases itself in sequence, with each review in a fresh context.

Claude Code mapping (one way to follow the rules, not a requirement): planner Opus medium, implementer Sonnet medium, reviewer Opus high, using the Superpowers skills brainstorming, writing-plans, subagent-driven-development, test-driven-development, requesting-code-review, verification-before-completion and finishing-a-development-branch.

Specs and ADRs are immutable (ADR 0001). A changed decision gets a new ADR. Plans are not rewritten later either; each task's commit ticks its own checkboxes.

## Architecture (ADR 0006)

1. Layers: `src/core` (pure domain logic: no framework, no audio, no browser APIs), `src/playback` (the only user of the audio library, behind a small player interface consuming core's note events; inside it, `playback/player` schedules notes and a `SoundEngine` makes sound, ADR 0021; the engine takes one note per call with its own velocity and articulation, publishes a catalogue of `SoundInfo` (range, articulations, pedal, download size, credit, character, ADR 0025; plain data in `core`), shares the one `AudioContext` the wiring creates, ADR 0022, and plays each part on its own channel, whose gain it sets and whose notes it can release without the others', ADR 0024, 0027), `src/state` (application state, persistence), `src/ui` (Svelte components, display and input only). Allowed imports: `ui` to `state`, `playback` and `core`; `state` to `core`; `playback` to `core`. `core` imports nothing outside itself. `ui` may import `core` directly, for types and pure helpers.
2. One job per module, small public entry. Modules in `core`, `state` and `playback` are flat folders, `src/<layer>/<module>/*.ts`, with the entry `index.ts`. Import other layers through the aliases `$core`, `$state`, `$playback`, `$ui`, as `$core/<module>`, never `$core/<module>/<file>`. Relative imports never go up (`../`). A module needing subfolders is too big: split it.
3. Pure, deterministic `core`: no globals, hidden state or clocks, no `Math.random` (randomness comes from an injected seeded generator).
4. Typed domain: distinct types for note names, MIDI numbers, steps, durations, Roman numerals. TypeScript strict, no `any`. Svelte 5 runes only (ADR 0004). A note starts at a `Position`, which may lie between steps, and fractional times are compared only through `$core/time`'s helpers (ADR 0028).
5. Small units: ESLint limits function length, complexity, parameters, nesting and file size.
6. Clean code: cohesive modules, clear names, no duplication, no dead code.
7. What is shown equals what plays: display and audio come from the same note events produced by `core`, and `core` keeps notes within the chosen sound's range (ADR 0022). The step grid shows a strum in the square where it starts, and words beside it say how far apart its notes are (ADR 0029).
8. Colours come from themes (ADR 0026): every colour is a named token given a value by each theme in `src/ui/themes.ts`; components use the tokens' custom properties (mixing them with `color-mix` is fine) and write no colour of their own. `scripts/theme-html.ts`, a Vite plugin, writes the default theme into `index.html` at build and dev time, so the page has its colours before the JavaScript runs.
9. No magic numbers (ADR 0023): a number gets a name that states its meaning, even when it is used once, except `-1`, `0`, `1` and `2`, which stay bare. A number counts as named when it is the value of a `const`, an object property, an enum member, a readonly class field, a class field's initial value or a parameter default, or the only argument of a domain-type constructor (`midi`, `step`, `stepCount`, `bpm`, `seconds`, `velocity`, `duration`, `position`, `level`, the list in `scripts/lint/magic-numbers.ts`, to which new constructors are added) whose result is the value of a `const`, an object property, a class field or a parameter default (`const STEPS_PER_BAR = stepCount(16)`, `{ low: midi(36) }`); other calls get no such pass. A numeric literal type or a type index is fine. No `eslint-disable` for this rule: give the number a name instead. A constant lives next to the code that owns its meaning, unexported; when a second module needs it, it moves to the module of the lowest layer that owns the concept, is exported through that module's entry and is imported along the allowed directions; a named domain concept may live in its module from the start. There is no global constants file. Numbers that are equal by coincidence are not duplicates. Values only one sound engine needs (envelopes, tuning) stay in that engine, and a test double repeats them rather than importing the engine (ADR 0021). A CSS value repeated across components becomes a custom property on the app's root. Lint covers `src` and `scripts` but not tests, root configuration files, CSS or member assignments (`this.count = 5`); review covers the last two.

Tonal is only allowed in `src/core/theory`; Tone.js only in sound-engine modules, `src/playback/*-sounds` (engines import it by deep path, never the bare `tone` entry, which creates its own `AudioContext`, ADR 0022), which only `src/main.ts` or `ui` import (ADR 0005, 0021); only `src/main.ts` creates an `AudioContext` (ADR 0022; `src/ui/sound-output.test.ts`, by that exact path, may create an `OfflineAudioContext`, and no other kind); Svelte not in `core` or `playback`; no magic numbers in `src` and `scripts` (the local rule `astrochord/no-magic-numbers`, ADR 0023). ESLint limits: functions 40 lines, complexity 10, 4 parameters, nesting depth 3, 3 nested callbacks, files 250 lines (blank lines and comments excluded; test files: no function-length limit, 4 nested callbacks). A lint-rule change needs matching rows in `tests/lint/rows.ts`, `tests/lint/rows-groups.ts` or `tests/lint/rows-numbers.ts` (exercised by `tests/lint/architecture.test.ts`), or in `tests/lint/spacing.test.ts`, so no rule silently matches nothing.

## Commands

Requires Node 24 (`.nvmrc`; ADR 0020). Set up with `sh scripts/setup.sh` (`npm ci` and the Playwright browsers); it fails before `npm ci` when the running Node is older than `.nvmrc` requires, with a message naming `.nvmrc` and the version. Agent cloud environments call it instead of repeating its steps (ADR 0016). A fresh Linux machine needs `npx playwright install --with-deps chromium webkit` once, as root, after `sh scripts/setup.sh`, so the Playwright version locked in `package-lock.json` (1.66) is the one used.

- `npm run dev`, `npm run build`, `npm run preview`: Vite.
- `npm run format`: Prettier write.
- `npm run fix`: ESLint `--fix`, then Prettier. Run it after editing; it adds the blank lines ADR 0019 requires.
- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run check:deps`, `npm run check:licences`, `npm run test`: the individual gates. `typecheck` also checks `src/core` against `tsconfig.core.json`, with no DOM types, so browser APIs in `core` fail to compile.
- `npm run check`: all of the gates above. Run it before each commit.
- `npm run test:e2e`: Playwright browser tests. Run it before each push.

The pre-commit hook (`.githooks/pre-commit`, enabled by `npm ci` or `npm install`, through the `prepare` script; ADR 0020) runs lint-staged (ESLint fix and Prettier on staged files), `check:deps`, `check:licences`, `typecheck` and `test`. Typecheck and tests run on the working tree, not the index, so finish or stash untracked and unstaged work before committing. CI has two jobs: `checks` (`npm run check`, uploading `.vitest/attachments/` when it fails) and `browser-tests` (`npm run test:e2e`, uploading `playwright-report/` and `test-results/` when it fails). It checks exactly what was committed.

## Testing (ADR 0007, 0018)

- Test-first in `core`. Unit tests sit next to the code as `*.test.ts`.
- Component tests for `ui` in `src/ui/**/*.test.ts`, run in Chromium.
- Playback tests check note events and the schedule against a fake `SoundEngine` (ADR 0007, 0018, 0021, 0022, 0024, 0027), including lookahead, cancelling, repeated notes, releasing one channel, channel gains and the not-loaded case; only the Tone.js engine, `src/playback/synth-sounds`, may be excluded, by exact file paths.
- `src/ui/sound-output.test.ts` renders the real engine in an `OfflineAudioContext` and measures what comes out: the low notes on a small speaker, how soon a note stops, that the limiter leaves quiet sound alone, that no loop goes past full scale, that a synth voice used again sounds like a new one and that a note of the fastest arpeggio is at least half as loud as at 1/16. It is a component test because that project runs in a browser, and it fakes the engine's clean-up timers, which would otherwise drop notes before they are rendered.
- `tests/config/source-files.test.ts` (rules in `tests/config/source-rules.ts`): `src/` holds only `.ts` and `.svelte` files. Dot-files and dot-folders are allowed (an empty `.gitkeep` keeps `src/core`, `src/state` and `src/playback` in a fresh clone), but code in a dot position is not: a code file (`.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.jsx`, `.svelte`) has no dot segment anywhere in its path, because Vitest's per-file threshold globs skip those paths, so coverage cannot see the code. `src/` holds no `*.d.ts` files either: `skipLibCheck` is on, so they would go unchecked (write a `.ts` file). `src/core` and `src/playback` also hold no `*.svelte` or `*.svelte.ts` files, so no component or rune can enter a framework-free layer.
- `tests/config/theme-colours.test.ts` (rules in `tests/config/colour-rules.ts`): no file in `src/` but `src/ui/themes.ts` writes a colour (a hex value, a colour function or a CSS named colour) in a style, a style attribute or a script string; test files are exempt, since they state the colours they expect. `src/ui/themes.test.ts` checks every theme's values and contrast (ADR 0026). Component tests get the default theme from `src/ui/test-setup.ts`.
- `tests/config/test-files.test.ts`: every `*.{test,spec}.{ts,js}` outside `tests/e2e/`, and none under a dot-folder, must match exactly one Vitest project. A new test location means updating `UNIT_TEST_INCLUDE` or `COMPONENT_TEST_INCLUDE` in `vitest.config.ts`.
- Browser tests in `tests/e2e/` for every user flow, in all six Playwright projects: Chromium and WebKit at iPhone, iPad and desktop sizes.
- Coverage thresholds apply per file: `core` 95% lines and 90% branches; `state`, `playback` and `scripts` 90/85; `ui` 80/70. Other files under `src/` outside the four layers need 100%. Exclude a file only through `COVERAGE_EXCLUSIONS` in `vitest.config.ts`, by exact path, with a reason. `tests/config/coverage-exclusions.test.ts` checks that every entry is an exact path that exists.

## Reviews (ADR 0017)

Every review finding is fixed, Minor included. Ask the owner only when a fix contradicts an ADR or spec, or needs considerable work.

## Dependencies (ADR 0013, 0015)

Never add a package without the owner's explicit approval, and update `dependencies.approved.json` in the same commit. Versions are exact: `.npmrc` sets `save-exact=true`, and `check:deps` fails on any direct dependency that is not a plain `x.y.z` (a prerelease suffix is allowed; no `^`, `~`, ranges or tags). The licence allowlist in `licences.policy.json` applies to the whole tree. `package-lock.json` must come from a real install, never `--package-lock-only`: the licence check reads it, and bundled dependencies only appear after extraction. `npm ci` in CI keeps this true. Prefer the tools' built-in features over plugins. Each `dependencies.approved.json` entry is the name plus a reason citing an ADR (the check enforces `(ADR NNNN`). Upgrades of approved packages need no new approval, unless a major version changes the licence or adds significant transitive dependencies. Licence exceptions need owner approval and a new ADR, and are listed in `licences.policy.json`. `check:licences` also fails on an exception that no package needs (a stale exception: it matches nothing, only runtime packages while dev-only, or only packages the allowlist already accepts), so remove it when the package goes.

## Git (ADR 0009, 0016)

- Branch names describe the unit of work, in lowercase words joined by hyphens (`v1-foundation`), with no agent prefix.
- One commit per unit of work, each leaving the checks passing. One pull request per work package. The description states the merge method: a merge commit for more than one commit, a rebase merge for a single commit. Squash merging is off. Branches must be up to date with `main` before merging (ADR 0009).
- Commit message: imperative, capitalised title of about 50 characters, no type prefix, no trailing period; a body explaining why, wrapped at 72; no emoji, no "This commit…", no file-by-file lists, no inflated wording. End with a trailer naming the agent. For Claude Code: `Co-Authored-By: Claude <noreply@anthropic.com>`. Other agents use their own name and no-reply address.
- The author email is always a no-reply address, never a personal one (ADR 0010). Commit with the Git identity and signing the environment provides. In the Claude Code cloud environment that is `Claude <noreply@anthropic.com>`, signed and shown as Verified. Never set `user.name`, `user.email` or `commit.gpgsign` to commit under the owner's name or unsigned. Earlier commits under the owner's name stay as they are; never rewrite them.
- Never use `--no-verify`.

## Writing ADRs and specs (ADR 0001)

- ADRs: `docs/adr/NNNN-title.md`. Title `# NNNN. Title`, then a list: `- **Date:**`, `- **Status:**` and, where relevant, `- **Supersedes:**` or `- **Amends:**`. Sections: Context, Decision, Consequences, Alternatives considered. The owner must accept an ADR before work relies on it.
- Specs: `docs/specs/YYYY-MM-DD-topic.md`.

## Domain conventions

Middle C is C3 (MIDI 60; ADR 0011). Use standard theory terms (tonic, dominant, Roman numerals, cadence names), each with a one-line plain-language hint (ADR 0012).
