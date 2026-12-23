import {
  audioContextPassRows,
  audioContextRows,
  renderContextFailRows,
  corePassRows,
  engineBoundaryPassRows,
  enginePassRows,
  groupRows,
  type FailRow,
  type Row,
} from './rows-groups.ts';
import { numberFailRows, numberPassRows } from './rows-numbers.ts';

// Generators for the limit rows. Each makes code exactly at, or one over, a limit.
const statements = (n: number) =>
  Array.from({ length: n }, (_, i) => `v${String(i)}();`).join('\n');
const functionOfLines = (n: number) => `export function f() {\n${statements(n - 2)}\n}`;
const fileOfLines = (n: number) => `${statements(n)}\n`;
const params = (n: number) =>
  `export const f = (${Array.from({ length: n }, (_, i) => `p${String(i)}: number`).join(', ')}) => 0;`;
const branches = (n: number) =>
  `export function f(x: number) {\n${Array.from({ length: n }, (_, i) => `if (x === 'k${String(i)}') { v(x); }`).join('\n')}\n}`;
const nestedIfs = (n: number) =>
  `export function f(x: number) {\n${'if (x) {\n'.repeat(n)}v(x);\n${'}\n'.repeat(n)}}`;
const nestedCallbacks = (n: number) =>
  `export const f = () => ${'a(() => '.repeat(n)}1${')'.repeat(n)};`;

const limits: { rule: string; over: string; atLimit: string }[] = [
  { rule: 'max-lines-per-function', over: functionOfLines(41), atLimit: functionOfLines(40) },
  { rule: 'complexity', over: branches(10), atLimit: branches(9) },
  { rule: 'max-params', over: params(5), atLimit: params(4) },
  { rule: 'max-depth', over: nestedIfs(4), atLimit: nestedIfs(3) },
  { rule: 'max-nested-callbacks', over: nestedCallbacks(4), atLimit: nestedCallbacks(3) },
  { rule: 'max-lines', over: fileOfLines(251), atLimit: fileOfLines(250) },
];

export const mustFail: FailRow[] = [
  ...groupRows,
  ...audioContextRows,
  ...renderContextFailRows,
  ...numberFailRows,
  {
    name: 'svelte file creates an AudioContext',
    file: 'src/ui/X.svelte',
    code: '<script lang="ts">const c = new AudioContext();</script>',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'svelte file imports tone',
    file: 'src/ui/X.svelte',
    code: '<script lang="ts">import \'tone\';</script>',
    rule: 'no-restricted-imports',
  },
  {
    name: 'svelte file imports tone dynamically',
    file: 'src/ui/X.svelte',
    code: '<script lang="ts">export const m = () => import(\'tone\');</script>',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'ui: import up into core',
    file: 'src/ui/x.ts',
    code: "import '../core/theory';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'state: dynamic import of a module internal',
    file: 'src/state/s/x.ts',
    code: "export const m = () => import('$core/theory/chords');",
    rule: 'no-restricted-syntax',
  },
  {
    name: 'ui: template-literal dynamic import',
    file: 'src/ui/x.ts',
    code: 'export const m = () => import(`tone`);',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'ui: computed dynamic import',
    file: 'src/ui/x.ts',
    code: 'export const m = (name: string) => import(name);',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: dynamic import of an allowed target',
    file: 'src/core/a/x.ts',
    code: "export const m = () => import('tone');",
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: Math.random',
    file: 'src/core/a/x.ts',
    code: 'export const r = Math.random();',
    rule: 'no-restricted-properties',
  },
  {
    name: 'core: Date.now',
    file: 'src/core/a/x.ts',
    code: 'export const t = Date.now();',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: new Date',
    file: 'src/core/a/x.ts',
    code: 'export const d = new Date();',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: Date()',
    file: 'src/core/a/x.ts',
    code: 'export const s = Date();',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: exported let',
    file: 'src/core/a/x.ts',
    code: 'export let n = 0;',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: module-level let',
    file: 'src/core/a/x.ts',
    code: 'let n = 0;\nexport const v = () => n;',
    rule: 'no-restricted-syntax',
  },
  {
    name: 'core: window',
    file: 'src/core/a/x.ts',
    code: 'export const w = window.innerWidth;',
    rule: 'no-restricted-globals',
  },
  {
    name: 'core: crypto',
    file: 'src/core/a/x.ts',
    code: 'export const c = crypto.randomUUID();',
    rule: 'no-restricted-globals',
  },
  {
    name: 'core: globalThis',
    file: 'src/core/a/x.ts',
    code: 'export const g = globalThis;',
    rule: 'no-restricted-globals',
  },
  {
    name: 'playback/sounds is not a sound engine (no -sounds suffix)',
    file: 'src/playback/sounds/x.ts',
    code: "import 'tone';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'playback/synth-sounds-extra is not a sound engine',
    file: 'src/playback/synth-sounds-extra/x.ts',
    code: "import 'tone';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'playback/-sounds has no engine name before the suffix',
    file: 'src/playback/-sounds/x.ts',
    code: "import 'tone';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'playback/synth-sounds/sub is not a sound-engine file',
    file: 'src/playback/synth-sounds/sub/x.ts',
    code: "import 'tone';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'playback/synthsounds is not a sound engine',
    file: 'src/playback/synthsounds/x.ts',
    code: "import 'tone';",
    rule: 'no-restricted-imports',
  },
  {
    name: 'explicit any',
    file: 'src/ui/x.ts',
    code: 'export const f = (a: any) => a;',
    rule: '@typescript-eslint/no-explicit-any',
  },
  ...limits.map(({ rule, over }) => ({
    name: `${rule}: one over the limit`,
    file: 'src/ui/x.ts',
    code: over,
    rule,
  })),
];

export const mustPass: Row[] = [
  ...audioContextPassRows,
  ...numberPassRows,
  {
    name: 'ui imports core',
    file: 'src/ui/x.ts',
    code: "import { c } from '$core/theory'; export const v = c;",
  },
  {
    name: 'ui imports playback',
    file: 'src/ui/x.ts',
    code: "import { p } from '$playback/p'; export const v = p;",
  },
  {
    name: 'ui imports state',
    file: 'src/ui/x.ts',
    code: "import { s } from '$state/s'; export const v = s;",
  },
  {
    name: 'ui imports svelte file',
    file: 'src/ui/x.ts',
    code: "import A from './A.svelte'; export const v = A;",
  },
  {
    name: 'ui imports core dynamically',
    file: 'src/ui/x.ts',
    code: "export const m = () => import('$core/theory');",
  },
  {
    name: 'ui imports core type',
    file: 'src/ui/x.ts',
    code: "export type T = typeof import('$core/theory');",
  },
  {
    name: 'state imports core',
    file: 'src/state/s/x.ts',
    code: "import { c } from '$core/theory'; export const v = c;",
  },
  {
    name: 'state imports svelte',
    file: 'src/state/s/x.svelte.ts',
    code: "import { untrack } from 'svelte'; export const v = untrack;",
  },
  {
    name: 'state imports core dynamically',
    file: 'src/state/s/x.ts',
    code: "export const m = () => import('$core/theory');",
  },
  {
    name: 'playback imports core',
    file: 'src/playback/p/x.ts',
    code: "import { c } from '$core/theory'; export const v = c;",
  },
  ...enginePassRows,
  ...engineBoundaryPassRows,
  ...corePassRows,
  ...limits.map(({ rule, atLimit }) => ({
    name: `${rule}: at the limit`,
    file: 'src/ui/x.ts',
    code: atLimit,
  })),
];
