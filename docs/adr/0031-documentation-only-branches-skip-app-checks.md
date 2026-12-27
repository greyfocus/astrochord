# 0031. Documentation-only branches skip the app's checks

- **Date:** 2026-12-27
- **Status:** Accepted
- **Amends:** ADR 0008 (GitHub Actions runs every check on every push and
  pull request)

## Context

Specs, ADRs and plans get pull requests of their own, before the code they
describe (ADR 0014). Each one waits seven to ten minutes for type checks,
unit tests and browser tests that Markdown cannot break.

`main` requires the jobs `checks` and `browser-tests`. A workflow left out
by a path filter never reports them, so the pull request could not be
merged.

Checks on the documentation itself may be added later.

## Decision

- **Documentation is Markdown in `docs/` or at the root.** Any other file
  counts as code, including Markdown under `src/` and other files in
  `docs/`, which the tests and lint do look at.
- **CI compares the whole branch with `main`**, not only the last push. A
  branch with any code in it gets every check, and so does one that moves
  code into `docs/`.
- **On a documentation-only branch** `checks` runs `npm run check:docs` and
  the test of the script that decides, and `browser-tests` runs nothing.
  Both jobs still run and succeed, so the rules on `main` stay as they
  are.
- **`npm run check:docs` is the home of documentation checks.** Today it
  only checks formatting, and Prettier leaves `docs/` alone, so nothing
  checks the contents of a spec, ADR or plan yet. It is part of `npm run check`, so what is added
  there runs on every branch.
- **`main` always gets every check**, also after a documentation change.
- The pre-commit hook is unchanged.

## Consequences

- A documentation pull request is ready to merge in about a minute.
- A green `browser-tests` on such a pull request means that there was
  nothing to test. Its skipped steps show it.
- A test that starts to read a Markdown file must move that file out of
  what counts as documentation, or into `check:docs`.

## Alternatives considered

- **`paths-ignore` on the workflow:** the required jobs stay pending
  forever.
- **A first job that decides, and an `if` on the other two:** GitHub counts
  a skipped job as passed, so if the first job failed, the tests would be
  skipped and the pull request could still be merged, unless each condition
  guards against it.
- **A separate workflow for documentation:** a second required job to add
  to the rules, for what one step does.
- **A ready-made action that filters paths:** one more dependency for a few
  lines of shell.
