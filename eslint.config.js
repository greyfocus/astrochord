import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import svelte from 'eslint-plugin-svelte';
import tseslint from 'typescript-eslint';
import { MAGIC_NUMBERS_CONFIG } from './scripts/lint/magic-numbers.ts';

/**
 * @param {string[]} patterns
 * @param {string} message
 */
const group = (patterns, message) => ({ group: patterns, message });

const UP = group(['..'], 'Relative imports never go up; use the layer alias (ADR 0006.2).');
const INTERNALS = group(
  ['$core/*/*', '$state/*/*', '$playback/*/*'],
  'Import a module only through its entry point, e.g. $core/<module> (ADR 0006.2).',
);
const TONAL = group(
  ['tonal', '@tonaljs/*'],
  'Tonal is only allowed in src/core/theory (ADR 0006.1).',
);
const TONE = group(
  ['tone'],
  'Tone.js is only allowed in sound-engine modules, src/playback/*-sounds (ADR 0005, ADR 0021).',
);
const ENGINES = group(
  ['$playback/?*-sounds'],
  'Only the app wiring (src/main.ts or ui) chooses a sound engine; playback modules use the SoundEngine interface (ADR 0021).',
);
const CONTEXT_NAME = '/^(webkit)?(Offline)?AudioContext$/';
// Every context but the standard offline one, which only renders and never sounds.
const LIVE_CONTEXT_NAME = '/^(webkit(Offline)?)?AudioContext$/';

/** @param {string} name A regex literal of the constructor names to ban. */
const banContexts = (name) => ({
  selector: [
    `NewExpression[callee.name=${name}]`,
    `NewExpression[callee.property.name=${name}]`,
    // Reported on the callee, so a `new` is flagged once and its arguments are never searched.
    'NewExpression > :matches(LogicalExpression, ConditionalExpression).callee' +
      `:has(Identifier[name=${name}])`,
  ].join(', '),
  message:
    'Only src/main.ts creates the AudioContext; engines and the player receive it (ADR 0022).',
});

const AUDIO_CONTEXT = banContexts(CONTEXT_NAME);
const NO_CONTEXT = { extraSyntax: [AUDIO_CONTEXT] };
const BARE_TONE_MESSAGE =
  'Import Tone.js by deep path (tone/build/esm/<file>.js): the whole entry creates its own AudioContext (ADR 0022).';
// Every name that reaches Tone's whole entry (the package has no exports map, so a directory or an
// extensionless path resolves to it). Spelled out, not built with patternToRegex, which would also
// match the deep paths. One source for no-restricted-imports and the syntax selectors.
const BARE_TONE_NAMES = String.raw`^tone(?:\/|\/build\/(?:esm(?:\/(?:index(?:\.js)?)?)?|Tone(?:\.js)?)\/?)?$`;
const BARE_TONE = ['ImportExpression', 'TSImportType'].map((type) => ({
  selector: `${type}[source.value=/${BARE_TONE_NAMES}/]`,
  message: BARE_TONE_MESSAGE,
}));
const BARE_TONE_PATTERNS = {
  regex: BARE_TONE_NAMES,
  caseSensitive: true,
  message: BARE_TONE_MESSAGE,
};
const SVELTE = group(
  ['svelte'],
  'core and playback are framework-free; Svelte is for state and ui (ADR 0006.1).',
);
const PLAYBACK = group(['$playback'], 'This layer must not import playback (ADR 0006.1).');
const STATE = group(['$state'], 'This layer must not import state (ADR 0006.1).');
const UI = group(['$ui'], 'This layer must not import ui (ADR 0006.1).');

/**
 * A bare pattern such as `tone` also covers its sub-paths, as in no-restricted-imports.
 * @param {string} pattern A gitignore-style import pattern, as used by no-restricted-imports. */
const patternToRegex = (pattern) => {
  const body = pattern
    .replace(/[.$^+()[\]{}|\\/]/g, '\\$&')
    .replace(/\?/g, '[^/]')
    .replace(/\*\*/g, '\0')
    .replace(/\*/g, '[^/]*')
    .replace(/\0/g, '.*');

  return `^${body}(?:\\/.*)?$`;
};

/**
 * Selectors that flag dynamic `import('x')` and `import('x')` types, which
 * no-restricted-imports does not see, built from the same groups.
 * @param {{ group: string[]; message: string }[]} groups
 * @param {{ dynamic: boolean }} options
 */
const importSelectors = (groups, { dynamic }) =>
  groups.flatMap(({ group: patterns, message }) => {
    const re = `/${patterns.map(patternToRegex).join('|')}/`;

    return [
      ...(dynamic ? [{ selector: `ImportExpression[source.value=${re}]`, message }] : []),
      { selector: `TSImportType[source.value=${re}]`, message },
    ];
  });

const NON_LITERAL_IMPORT = {
  selector: "ImportExpression[source.type!='Literal']",
  message: 'Dynamic imports must use a string literal, so the layer rules can check them.',
};

/**
 * @param {{ group: string[]; message: string }[]} groups
 * @param {{ dynamic?: boolean; extraSyntax?: { selector: string; message: string }[]; patterns?: { regex: string; message: string }[] }} [options]
 * @returns {import('eslint').Linter.RulesRecord}
 */
const restrictImports = (groups, { dynamic = true, extraSyntax = [], patterns = [] } = {}) => ({
  'no-restricted-imports': ['error', { patterns: [...groups, ...patterns] }],
  'no-restricted-syntax': [
    'error',
    ...extraSyntax,
    ...(dynamic ? [NON_LITERAL_IMPORT] : []),
    ...importSelectors(groups, { dynamic }),
  ],
});

const PURITY = 'core must be pure (ADR 0006.3)';
const CORE_GLOBALS = [
  'window',
  'document',
  'navigator',
  'self',
  'globalThis',
  'localStorage',
  'sessionStorage',
  'crypto',
  'setTimeout',
  'setInterval',
  'queueMicrotask',
  'requestAnimationFrame',
  'performance',
  'fetch',
  'AudioContext',
];
/**
 * @param {string} selector
 * @param {string} message
 */
const syntax = (selector, message) => ({ selector, message: `${message}: ${PURITY}.` });

const PLAYBACK_RESTRICTED = [UP, INTERNALS, TONAL, TONE, ENGINES, SVELTE, STATE, UI];

const coreCommon = [UP, INTERNALS, TONAL, TONE, SVELTE, PLAYBACK, STATE, UI];

// Core bans every dynamic import() outright, so only import types need the group selectors.
const corePurity = [
  syntax('ImportExpression', 'Dynamic import bypasses the import rules'),
  syntax("NewExpression[callee.name='Date']", 'new Date() reads the clock'),
  syntax("CallExpression[callee.name='Date']", 'Date() reads the clock'),
  syntax(
    "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    'Date.now() reads the clock',
  ),
  syntax("Program > VariableDeclaration[kind='let']", 'Module-level let is hidden state'),
  syntax(
    "ExportNamedDeclaration > VariableDeclaration[kind='let']",
    'Exported let is hidden state',
  ),
];

/**
 * Blank lines that Prettier keeps but never adds (ADR 0019). The first two
 * entries are ESLint's original `newline-after-var` and `newline-before-return`,
 * which this rule replaced; the rest separate control flow and multi-line blocks.
 */
const DECLARATIONS = ['const', 'let', 'var'];
const CONTROL_FLOW = ['if', 'for', 'while', 'do', 'switch', 'try', 'throw'];
/** @type {import('eslint').Linter.RulesRecord} */
const SPACING = {
  '@stylistic/padding-line-between-statements': [
    'error',
    { blankLine: 'always', prev: DECLARATIONS, next: '*' },
    { blankLine: 'any', prev: DECLARATIONS, next: DECLARATIONS },
    { blankLine: 'always', prev: 'import', next: '*' },
    { blankLine: 'any', prev: 'import', next: 'import' },
    { blankLine: 'always', prev: '*', next: 'return' },
    { blankLine: 'always', prev: '*', next: CONTROL_FLOW },
    { blankLine: 'always', prev: 'multiline-block-like', next: '*' },
    { blankLine: 'always', prev: '*', next: 'multiline-block-like' },
  ],
  // Fields may stay together; methods are always set apart.
  '@stylistic/lines-between-class-members': [
    'error',
    {
      enforce: [
        { blankLine: 'always', prev: '*', next: 'method' },
        { blankLine: 'always', prev: 'method', next: '*' },
      ],
    },
  ],
};

const rootDir = import.meta.dirname;

export default defineConfig(
  globalIgnores([
    'dist',
    'coverage',
    'playwright-report',
    'test-results',
    'docs',
    '.superpowers',
    '.vitest',
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  svelte.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: rootDir,
        extraFileExtensions: ['.svelte'],
      },
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  { files: ['**/*.svelte'], rules: { 'no-undef': 'off' } },
  {
    rules: {
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'max-depth': ['error', 3],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
      'max-nested-callbacks': ['error', 3],
    },
  },
  { plugins: { '@stylistic': stylistic }, rules: SPACING },
  // No magic numbers in src and scripts (ADR 0023).
  MAGIC_NUMBERS_CONFIG,
  {
    files: ['**/*.test.ts', 'tests/**'],
    rules: { 'max-lines-per-function': 'off', 'max-nested-callbacks': ['error', 4] },
  },
  {
    files: ['src/**/*.{ts,svelte}'],
    rules: restrictImports([UP, INTERNALS, TONAL, TONE], NO_CONTEXT),
  },
  {
    files: ['src/main.ts'],
    rules: restrictImports([UP, INTERNALS, TONAL, TONE]),
  },
  {
    // They render the engine offline to measure what it puts out.
    files: ['src/ui/sound-output.test.ts', 'src/ui/sound-shapes.test.ts'],
    rules: restrictImports([UP, INTERNALS, TONAL, TONE], {
      extraSyntax: [banContexts(LIVE_CONTEXT_NAME)],
    }),
  },
  {
    files: ['src/core/**/*.{ts,svelte}'],
    rules: {
      ...restrictImports(coreCommon, { dynamic: false, extraSyntax: corePurity }),
      'no-restricted-globals': [
        'error',
        ...CORE_GLOBALS.map((name) => ({ name, message: `${name} is forbidden: ${PURITY}.` })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: `Math.random is forbidden: ${PURITY}.` },
      ],
    },
  },
  {
    files: ['src/core/theory/**/*.{ts,svelte}'],
    rules: restrictImports(
      coreCommon.filter((g) => g !== TONAL),
      {
        dynamic: false,
        extraSyntax: corePurity,
      },
    ),
  },
  {
    files: ['src/state/**/*.{ts,svelte}'],
    rules: restrictImports([UP, INTERNALS, TONAL, TONE, PLAYBACK, UI], NO_CONTEXT),
  },
  {
    files: ['src/playback/**/*.{ts,svelte}'],
    rules: restrictImports(PLAYBACK_RESTRICTED, NO_CONTEXT),
  },
  {
    files: ['src/playback/?*-sounds/*.{ts,svelte}'],
    rules: restrictImports(
      PLAYBACK_RESTRICTED.filter((g) => g !== TONE),
      { extraSyntax: [AUDIO_CONTEXT, ...BARE_TONE], patterns: [BARE_TONE_PATTERNS] },
    ),
  },
);
