import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { colourProblems } from './colour-rules.ts';
import { listFiles } from './walk.ts';

const svelte = (style: string) => colourProblems('A.svelte', `<style>\n${style}\n</style>`);
const markup = (source: string) => colourProblems('A.svelte', source);
const script = (source: string) => colourProblems('a.ts', source);

describe('colourProblems in style blocks', () => {
  test.each([
    'a { color: #fff; }',
    'a { border: 1px solid #5B627E; }',
    'a { color: rgb(0 0 0); }',
    'a { color: oklch(60% 0.1 200); }',
    'a { background: color-mix(in srgb, red, var(--x)); }',
    'a { --mine: RebeccaPurple; }',
    'a { color: var(--x, black); }',
    '@media (min-width: 1px) { a { background: linear-gradient(white, var(--x)); } }',
  ])('rejects %s', (style) => {
    expect(svelte(style)).toHaveLength(1);
  });

  test.each([
    'a { color: var(--surface); }',
    'a { background: color-mix(in srgb, var(--a) 70%, var(--shade)); }',
    '#app { margin: 0; }',
    '#add:hover { margin: 0; }',
    '.black { white-space: nowrap; }',
    'a { background: var(--white-key); border-color: transparent; color: currentcolor; }',
    'a { width: calc(tan(45deg) * 1px); }',
    'a { font-family: "Arial Black"; content: "#fff"; }',
    '/* red */ a { margin: 0; }',
  ])('accepts %s', (style) => {
    expect(svelte(style)).toEqual([]);
  });
});

describe('colourProblems in markup', () => {
  test.each([
    '<p style="color: red"></p>',
    '<p style="width: {w}px; background: #fff"></p>',
    '<p style:color="red"></p>',
    "<p style:--part={on ? 'gold' : 'var(--a)'}></p>",
    "<p style:box-shadow={on ? '0 0 4px red' : 'none'}></p>",
    "<p style={on ? 'margin: 0; text-decoration: underline red' : ''}></p>",
    '<p style={`width: ${w}px; text-decoration: ${line} red`}></p>',
    "<svg><rect fill={on ? 'url(#a) red' : 'none'} /></svg>",
    "<p style:color={on ? '#fff' : 'var(--a)'}></p>",
    '<p style:border={`1px solid ${c} #000`}></p>',
    '<svg><rect fill="black" /></svg>',
  ])('rejects %s', (source) => {
    expect(markup(source)).toHaveLength(1);
  });

  test.each([
    '<p style="color: var(--text); white-space: nowrap"></p>',
    '<p class="black" class:black={key.black}>The white keys are red hot</p>',
    "<p style:--part={'var(--chord-part)'}></p>",
    '<svg><rect fill="var(--ink)" /></svg>',
    "<p style={on ? 'white-space: nowrap; color: var(--red-x)' : ''}></p>",
    "<p title={on ? 'The red one' : ''}></p>",
  ])('accepts %s', (source) => {
    expect(markup(source)).toEqual([]);
  });

  test('rejects a colour in a component script', () => {
    expect(markup('<script lang="ts">const c: string = "#123456";</script>')).toHaveLength(1);
  });
});

describe('colourProblems in TypeScript strings', () => {
  test.each([
    "const a = '#fff';",
    "const a = 'rgba(0, 0, 0, 0.5)';",
    "const a = 'black';",
    "const a = 'color: red';",
    "const a = '1px solid white';",
    "const a = 'color-mix(in srgb, red, var(--x))';",
    'const a = `background: ${x}; border-color: navy`;',
    'const a = `${x} hsl(0 0% 0%)`;',
  ])('rejects %s', (source) => {
    expect(script(source)).toHaveLength(1);
  });

  test.each([
    "const a = 'The white keys, a darker colour: red hot';",
    "const a = '.black'; const b = 'white-space';",
    "const a = 'var(--white-key)'; const b = 'transparent';",
    'const a = k.black; // #fff',
    "const a = document.querySelector('#app');",
    "const a = 'C#add9';",
  ])('accepts %s', (source) => {
    expect(script(source)).toEqual([]);
  });

  test('names the file and the colour', () => {
    expect(script("const a = '#fff';")).toEqual([
      "a.ts: '#fff' writes a colour; use a theme token",
    ]);
  });
});

// The theme table holds the colours; tests state the colours they expect.
const files = listFiles('src').filter(
  (path) =>
    /\.(ts|svelte)$/.test(path) && !path.endsWith('.test.ts') && path !== 'src/ui/themes.ts',
);

test('the walk finds components and modules', () => {
  expect(files).toContain('src/ui/KeyRow.svelte');
  expect(files).toContain('src/main.ts');
});

test('only the theme table writes colours', () => {
  expect(files.flatMap((path) => colourProblems(path, readFileSync(path, 'utf8')))).toEqual([]);
});
