import { defineConfig, mergeConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import viteConfig from './vite.config.ts';

// Files left out of coverage. Only exact paths, each with a reason.
// tests/config/coverage-exclusions.test.ts checks that each path exists.
export const COVERAGE_EXCLUSIONS = [
  // App wiring: creates the AudioContext and the engine, covered by the browser tests.
  'src/main.ts',
  // The page to print's wiring: finds the element and mounts, covered by the browser tests.
  'src/print.ts',
  // Command-line shells: read files, logic is in scripts/lib and unit-tested;
  // run by `npm run check` in the hook and CI.
  'scripts/check-dependencies.ts',
  'scripts/check-licences.ts',
  // Tone.js adapter: needs real audio (ADR 0018, 0021); its bookkeeping is NoteLedger, tested in
  // player; the browser tests run it.
  'src/playback/synth-sounds/engine.ts',
  'src/playback/synth-sounds/voices.ts',
];

// Test file globs per Vitest project. tests/config/test-files.test.ts checks
// that every test file is matched by exactly one of them.
export const UNIT_TEST_INCLUDE = [
  'src/{core,state,playback}/**/*.test.ts',
  'scripts/**/*.test.ts',
  'tests/lint/**/*.test.ts',
  'tests/config/**/*.test.ts',
];
export const COMPONENT_TEST_INCLUDE = ['src/ui/**/*.test.ts'];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'node',
            include: UNIT_TEST_INCLUDE,
          },
        },
        {
          extends: true,
          test: {
            name: 'component',
            include: COMPONENT_TEST_INCLUDE,
            setupFiles: ['src/ui/test-setup.ts'],
            browser: {
              enabled: true,
              provider: playwright(),
              headless: true,
              instances: [{ browser: 'chromium' }],
            },
          },
        },
      ],
      coverage: {
        provider: 'v8',
        // Everything under src and scripts is measured, so a file without
        // tests counts as 0% and fails its threshold. The globs name only
        // .ts and .svelte files: tests/config/source-files.test.ts forbids
        // other source files and dot-folders under src.
        include: ['src/**/*.{ts,svelte}', 'scripts/**/*.ts'],
        exclude: ['**/*.test.ts', '**/*.d.ts', ...COVERAGE_EXCLUSIONS],
        thresholds: {
          'src/core/**/*.{ts,svelte}': { perFile: true, lines: 95, branches: 90 },
          'src/state/**/*.{ts,svelte}': { perFile: true, lines: 90, branches: 85 },
          'src/playback/**/*.{ts,svelte}': { perFile: true, lines: 90, branches: 85 },
          'src/ui/**/*.{ts,svelte}': { perFile: true, lines: 80, branches: 70 },
          'scripts/**/*.ts': { perFile: true, lines: 90, branches: 85 },
          // Code outside the four layers must move into a layer, or be
          // excluded by exact path with a reason. These catch-alls demand
          // full coverage, so a stray file cannot slip through unchecked.
          // The second one covers folders that only start with a layer name
          // (ui-kit, core-utils), which the extglob in the third one misses.
          'src/*.{ts,svelte}': { perFile: true, lines: 100, branches: 100 },
          'src/{core,state,playback,ui}?*/**/*.{ts,svelte}': {
            perFile: true,
            lines: 100,
            branches: 100,
          },
          'src/!(core|state|playback|ui)/**/*.{ts,svelte}': {
            perFile: true,
            lines: 100,
            branches: 100,
          },
        },
      },
    },
  }),
);
