import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

const script = resolve('scripts/ci-scope.sh');

// Git sets GIT_DIR and the like while it runs a hook; they would point the
// commands below at this repository instead of the temporary one.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

let repo: string;

const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env, stdio: 'pipe' });

const write = (path: string) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), `${path}\n`);
};

const gitAsAuthor = (...args: string[]) =>
  git(
    ...['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid'],
    ...['-c', 'commit.gpgsign=false', ...args],
  );

const commit = () => {
  git('add', '--all');
  gitAsAuthor('commit', '--quiet', '--message', 'Change');
};

const commitFiles = (...paths: string[]) => {
  paths.forEach(write);
  commit();
};

const scope = () => spawnSync('/bin/sh', [script], { cwd: repo, env, encoding: 'utf8' });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'ci-scope-'));
  git('init', '--quiet');
  commitFiles('README.md', 'src/main.ts');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

test.each([
  ['a file in docs/', ['docs/plans/a.md']],
  ['a file at the root', ['AGENTS.md']],
  ['both', ['docs/adr/b.md', 'CLAUDE.md']],
])('Markdown only, %s, is documentation only', (_, paths) => {
  commitFiles(...paths);

  expect(scope().stdout).toBe('docs-only=true\n');
});

test.each([
  ['code', ['src/core/a.ts']],
  ['code beside documentation', ['docs/a.md', 'src/core/a.ts']],
  ['Markdown inside src/', ['src/core/notes.md']],
  ['code inside docs/', ['docs/a.test.ts']],
  ['the workflow', ['.github/workflows/ci.yml']],
  ['a name that only contains .md', ['a.md.ts']],
])('%s is not documentation only', (_, paths) => {
  commitFiles(...paths);

  expect(scope().stdout).toBe('docs-only=false\n');
});

test('code in an earlier commit of the branch counts', () => {
  commitFiles('src/core/a.ts');
  commitFiles('docs/a.md');

  expect(scope().stdout).toBe('docs-only=false\n');
});

test('code moved into a Markdown file in docs/ counts', () => {
  mkdirSync(join(repo, 'docs'));
  renameSync(join(repo, 'src/main.ts'), join(repo, 'docs/main.md'));
  commit();

  expect(scope().stdout).toBe('docs-only=false\n');
});

test('code that main gained after the branch started does not count', () => {
  git('checkout', '--quiet', '-b', 'topic');
  commitFiles('docs/a.md');
  git('checkout', '--quiet', '--detach', 'origin/main');
  commitFiles('src/core/a.ts');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('checkout', '--quiet', 'topic');

  expect(scope().stdout).toBe('docs-only=true\n');

  // The merge commit that a pull request's run checks out.
  git('checkout', '--quiet', '--detach', 'origin/main');
  gitAsAuthor('merge', '--quiet', '--no-ff', '--message', 'Merge', 'topic');

  expect(scope().stdout).toBe('docs-only=true\n');
});

test('main itself, with nothing to compare, is not documentation only', () => {
  expect(scope().stdout).toBe('docs-only=false\n');
});

test('fails when the file names cannot be filtered', () => {
  const bin = join(repo, 'bin');

  mkdirSync(bin);
  writeFileSync(join(bin, 'grep'), '#!/bin/sh\nexit 2\n', { mode: 0o755 });
  commitFiles('docs/a.md');

  const result = spawnSync('/bin/sh', [script], {
    cwd: repo,
    env: { ...env, PATH: `${bin}:${process.env.PATH ?? ''}` },
    encoding: 'utf8',
  });

  expect(result.status).not.toBe(0);
  expect(result.stdout).toBe('');
});

test('fails without a main branch to compare with', () => {
  git('update-ref', '-d', 'refs/remotes/origin/main');

  const result = scope();

  expect(result.status).not.toBe(0);
  expect(result.stdout).toBe('');
});
