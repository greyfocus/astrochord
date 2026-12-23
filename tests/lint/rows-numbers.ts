import type { FailRow, Row } from './rows-groups.ts';

const RULE = 'astrochord/no-magic-numbers';
const CODE_FILES = [
  'src/core/a/x.ts',
  'src/playback/p/x.ts',
  'src/state/s/x.ts',
  'src/ui/x.ts',
  'src/main.ts',
  'scripts/x.ts',
];
const SVELTE_FILE = 'src/ui/X.svelte';
const script = (body: string) => `<script lang="ts">\n${body}\n</script>\n`;

const FAILING_CODE: Record<string, string> = {
  'a number in an expression': 'export const f = (x: number) => x * 7;',
  'a constructor with two arguments': 'export const X = midi(3, 4);',
  'a constructor in a let': 'export let X = midi(16);',
  'a constructor in a sum': 'export const X = midi(3) + y;',
  'a constructor passed on': 'export const X = f(midi(3));',
  'a call that is no constructor': 'export const s = x.padStart(3);',
  'a method named like a constructor': 'export const X = a.midi(3);',
  'a number in a let': 'export let X = 5;',
  'a duration passed on': 'export const X = f(duration(0.25));',
  'a position passed on': 'export const X = f(position(2.5));',
  'a level passed on': 'export const X = f(level(55));',
};

const failRow = (name: string, file: string, code: string): FailRow => ({
  name: `${RULE}: ${name} in ${file}`,
  file,
  code,
  rule: RULE,
});

export const numberFailRows: FailRow[] = [
  ...CODE_FILES.flatMap((file) =>
    Object.entries(FAILING_CODE).map(([name, code]) => failRow(name, file, code)),
  ),
  failRow(
    'a number in a svelte script',
    SVELTE_FILE,
    script('export const f = (x: number) => x * 7;'),
  ),
  failRow('a number in a svelte template', SVELTE_FILE, '<p>{x * 7}</p>\n'),
];

const PASSING_CODE: Record<string, string> = {
  'the numbers -1, 0, 1 and 2': 'export const f = (x: number) => [x * -1, x + 0, x * 1, x / 2];',
  'a const': 'export const MAX = 127;',
  'a constructor in a const': 'export const X = stepCount(16);',
  'a negative constructor argument': 'export const X = seconds(-16);',
  'a duration in a const': 'export const D = duration(0.25);',
  'a position in a const': 'export const P = position(2.5);',
  'a level in a const': 'export const L = level(55);',
  'a constructor in an object property': 'export const R = { low: midi(36) };',
  'a constructor in a class field': 'export class A { readonly t = seconds(0.1); }',
  'a constructor in a parameter default': 'export const f = (t = seconds(0.1)) => t;',
  'an enum member': 'export enum E { A = 5 }',
  'a readonly class field': 'export class A { readonly n = 5; }',
  'a default parameter value': 'export const f = (n = 5) => n;',
  'a numeric literal type': 'export type T = 5 | 6;',
  'a class field': 'export class A { n = 5; }',
  'a type index': 'export type T = [string, string, string, string][3];',
};

const passRow = (name: string, file: string, code: string): Row => ({
  name: `${RULE}: ${name} in ${file}`,
  file,
  code,
});

export const numberPassRows: Row[] = [
  ...CODE_FILES.flatMap((file) =>
    Object.entries(PASSING_CODE).map(([name, code]) => passRow(name, file, code)),
  ),
  passRow('a const in a svelte script', SVELTE_FILE, script('export const MAX = 127;')),
  passRow('a number in a test file', 'src/core/a/x.test.ts', 'export const y = 7 * 9;'),
  passRow('a number in tests/', 'tests/x.ts', 'export const y = 7 * 9;'),
];
