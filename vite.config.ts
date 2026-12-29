import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { themeHtmlPlugin } from './scripts/theme-html.ts';

export default defineConfig({
  plugins: [svelte(), themeHtmlPlugin()],
  build: {
    rolldownOptions: {
      // The app, and the page to print (ADR 0033).
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        print: fileURLToPath(new URL('./print.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      $core: fileURLToPath(new URL('./src/core', import.meta.url)),
      $state: fileURLToPath(new URL('./src/state', import.meta.url)),
      $playback: fileURLToPath(new URL('./src/playback', import.meta.url)),
      $ui: fileURLToPath(new URL('./src/ui', import.meta.url)),
    },
  },
});
