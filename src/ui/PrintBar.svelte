<!--
  The page's bar, on screen only: back to the app, and printing. In an app opened from the Home
  Screen printing may do nothing, so there the address is copied instead.
-->
<script lang="ts">
  import {
    BACK_LABEL,
    COPIED,
    COPY_HINT,
    COPY_LABEL,
    NOT_COPIED,
    PRINT_HINT,
    PRINT_LABEL,
  } from './print-copy.js';

  interface Props {
    homeScreen: boolean;
    /** Whether there is a loop on the page to print. */
    printable: boolean;
  }

  const { homeScreen, printable }: Props = $props();

  let said = $state('');

  async function copy(): Promise<void> {
    // Emptied first, so that the same words are announced again.
    said = '';

    try {
      await navigator.clipboard.writeText(location.href);
      said = COPIED;
    } catch {
      said = NOT_COPIED;
    }
  }

  function print(): void {
    window.print();
  }
</script>

<nav>
  <a class="action" href="./">{BACK_LABEL}</a>
  {#if printable}
    <button class="action" type="button" onclick={homeScreen ? () => void copy() : print}>
      {homeScreen ? COPY_LABEL : PRINT_LABEL}
    </button>
    <p>{homeScreen ? COPY_HINT : PRINT_HINT}</p>
  {/if}
  <p role="status">{said}</p>
</nav>

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  p {
    margin: 0;
    color: var(--print-muted);
  }

  @media print {
    nav {
      display: none;
    }
  }
</style>
