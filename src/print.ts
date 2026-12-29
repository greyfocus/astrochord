/** The page to print's wiring: it starts no app, opens no storage and makes no sound (ADR 0033). */
import { mount } from 'svelte';
import { SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import PrintPage from '$ui/PrintPage.svelte';
import { PRINT_PAGE, applyTheme } from '$ui/themes';

// TypeScript's DOM types lack this property of Safari's on the iPhone and iPad.
declare global {
  interface Navigator {
    /** Whether the page was opened from the Home Screen. */
    readonly standalone?: boolean;
  }
}

const target = document.getElementById('page');

if (target === null) {
  throw new Error('Missing #page element');
}

// print.html arrives with these colours (scripts/theme-html.ts); this writes them as main.ts does.
applyTheme(document.documentElement, PRINT_PAGE);

mount(PrintPage, {
  target,
  props: { catalogue: SYNTH_CATALOGUE, homeScreen: navigator.standalone === true },
});
