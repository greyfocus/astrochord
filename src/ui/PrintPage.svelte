<!-- The page to print: every part's roll of the loop that the address carries (ADR 0033). -->
<script lang="ts">
  import type { SoundCatalogue } from '$core/arrangement';
  import { printLayout } from '$core/print';
  import { partSequence } from '$core/readout';
  import { NO_SWING } from '$core/swing';
  import { readAddress } from '$state/address';
  import { arrangeLoop } from '$state/arranged';

  import { loopLine } from './loops-copy.js';
  import { cellsOfParts } from './part-cells.js';
  import PrintBar from './PrintBar.svelte';
  import { MIDDLE_C, NEWER_PAGE, NO_LOOP, partDetail } from './print-copy.js';
  import PrintRoll from './PrintRoll.svelte';
  import { barTexts, barTitle } from './roll-copy.js';
  import { listSwingLine, rollSwingLine } from './swing-copy.js';

  interface Props {
    catalogue: SoundCatalogue;
    /** Whether the page runs as an app opened from the Home Screen. */
    homeScreen: boolean;
  }

  const { catalogue, homeScreen }: Props = $props();

  /** The tab's title when there is no loop to name it after. */
  const APP_NAME = 'Astrochord';

  let hash = $state(location.hash);

  const reading = $derived(readAddress(hash));

  /** All that the page draws; null when the address has no loop to show. */
  const shown = $derived.by(() => {
    if (reading.status !== 'read') return null;

    const { name, content } = reading;
    const { settings, parts } = content;
    const { meter } = settings;
    const { key, chords, sequence } = arrangeLoop(content, catalogue);
    const cells = cellsOfParts(parts, meter);
    const layout = printLayout(sequence, meter, cells, settings.swing);

    if (layout.parts.size === 0) return null;

    const own = [...layout.parts].map(([part, { paces, swing }]) => {
      const late = swing === NO_SWING ? null : swing;
      const detail = [
        partDetail(part, { arp: parts.arp, meter, paces }),
        late === null ? '' : rollSwingLine(late),
      ]
        .filter((words) => words !== '')
        .join(' · ');
      const texts = barTexts(partSequence(sequence, part), chords, meter, cells[part]);
      const first = late === null ? [] : [listSwingLine(late)];

      return [part, { detail, texts, first }] as const;
    });
    const titles = chords.map((chord, bar) => barTitle(bar, chord));

    return { name, line: loopLine(settings, key), layout, words: new Map(own), titles };
  });
</script>

<svelte:window
  onhashchange={() => {
    hash = location.hash;
  }}
/>
<svelte:head>
  <title>{shown?.name ?? APP_NAME}</title>
</svelte:head>

<main>
  <PrintBar {homeScreen} printable={shown !== null} />
  {#if shown === null}
    <p>{reading.status === 'newer' ? NEWER_PAGE : NO_LOOP}</p>
  {:else}
    <header>
      <h1>{shown.name}</h1>
      <p>{shown.line}</p>
    </header>
    {#each shown.layout.lines as { bars, rolls }, index (index)}
      {#each rolls as roll (roll.part)}
        {@const shared = shown.layout.parts.get(roll.part)}
        {@const words = shown.words.get(roll.part)}
        {#if shared !== undefined && words !== undefined}
          <PrintRoll
            {roll}
            {shared}
            {bars}
            width={shown.layout.width}
            titles={bars.map((bar) => shown.titles[bar] ?? '')}
            detail={words.detail}
            texts={[...words.first, ...bars.map((bar) => words.texts[bar] ?? '')]}
          />
        {/if}
      {/each}
    {/each}
    <footer>{MIDDLE_C}</footer>
  {/if}
</main>

<style>
  @page {
    margin: 10mm;
  }

  /* The app's styles are not here: it paints with the themes' tokens. */
  :global(html),
  :global(body) {
    margin: 0;
    background: var(--print-paper);
    color: var(--print-text);
    font-family:
      system-ui,
      -apple-system,
      'Segoe UI',
      Roboto,
      sans-serif;
  }

  :global(.visually-hidden) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  /* The one button and link style. */
  :global(.action) {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--print-bar);
    border-radius: 0.5rem;
    background: var(--print-paper);
    color: var(--print-text);
    font: inherit;
    text-decoration: none;
  }

  @media screen {
    main {
      max-width: 60rem;
      margin: 0 auto;
      padding: 1rem;
      overflow-wrap: anywhere;
    }
  }

  h1 {
    margin: 0;
    font-size: 1.3rem;
  }

  header p {
    margin: 0 0 0.75rem;
  }

  footer {
    margin-top: 0.5rem;
    font-size: 0.8rem;
    color: var(--print-muted);
  }

  /* A little room between one roll and the next. */
  main > :global(.visually-hidden + div) {
    margin-top: 0.75rem;
  }
</style>
