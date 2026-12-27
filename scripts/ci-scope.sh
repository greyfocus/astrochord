#!/bin/sh
# Says whether a branch changes documentation only, so CI can skip the
# application's checks (ADR 0031). Documentation is Markdown in docs/ or at
# the root. Prints a step output for GitHub Actions: docs-only=true or
# docs-only=false. Needs the history of the branch and of origin/main.
set -eu

# --no-renames lists a moved file under its old path too, so moving code into
# docs/ counts as a change to code.
changed=$(git diff --name-only --no-renames origin/main...HEAD)

# grep exits with 1 when no line is left, which is fine; any other failure
# stops the script, so an error never passes for "documentation only".
code=$(printf '%s\n' "$changed" | grep -vE '^(docs/.+|[^/]+)\.md$' || test $? -eq 1)

# On main nothing differs from origin/main, so main always gets every check.
if [ -n "$changed" ] && [ -z "$code" ]; then
  echo 'docs-only=true'
else
  echo 'docs-only=false'
fi
