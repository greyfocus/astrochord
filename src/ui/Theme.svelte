<!-- The page's custom properties other than colours (themes.ts has those) and base styles. -->

<style>
  :global(html) {
    /* What is behind the content: the page, or a pane of the wide layout. */
    --backdrop: var(--ink);
    --control-border: 1px solid var(--border);
    --body-text: 1rem;
    --touch-target: 44px;
    --radius: 0.5rem;
    --small-text: 0.9rem;
    --space-xs: 0.25rem;
    --space-s: 0.5rem;
    --space-m: 0.75rem;
    --function-border: 4px;
    /* The width of the fade at an edge the row of chords goes past. */
    --row-fade: 1.5rem;
    --heading-size: 1.1rem;
    --disabled-opacity: 0.5;
    --step-size: 2.75rem;
    --min-key-width: 14px;
    --key-height: 7rem;
    --lane-height: 3.5rem;
    /* The target of a button at a lane's end. */
    --tool-width: 3rem;
    --cell-text-size: 0.7rem;
    --key-label-size: 0.5rem;
    --marker-width: 2px;
    --dot-size: 0.75rem;
    --swatch-size: 1rem;
    --sheet-half: 60dvh;
    /* Capped by the screen's width, so large text leaves the middle pane room. */
    --left-pane: min(19rem, 29vw);
    --right-pane: min(23.5rem, 34vw);
    --page-max: 100rem;
  }

  :global([data-function='tonic']) {
    --function: var(--tonic);
  }

  :global([data-function='subdominant']) {
    --function: var(--subdominant);
  }

  :global([data-function='dominant']) {
    --function: var(--dominant);
  }

  :global([data-part='chords']) {
    --part: var(--chord-part);
  }

  :global([data-part='arp']) {
    --part: var(--arp-part);
  }

  :global([data-part='bass']) {
    --part: var(--bass-part);
  }

  :global([data-part='drums']) {
    --part: var(--drums-part);
  }

  /*
   * The browser must not scroll the page to follow the stage when it is pinned or let go, nor
   * bounce it at its ends.
   */
  :global(html) {
    overflow-anchor: none;
    overscroll-behavior: none;
  }

  /* A scroll bar that takes room has it kept, so that nothing shifts when what is open changes. */
  :global(html:has(main[data-layout='compact'])) {
    scrollbar-gutter: stable;
  }

  /* Lower than a lane is by default, since there are four of them under one another. */
  :global(main[data-layout='compact']) {
    --lane-height: 3rem;
  }

  :global(html),
  :global(body) {
    margin: 0;
    background: var(--ink);
    color: var(--text);
    font-family:
      system-ui,
      -apple-system,
      'Segoe UI',
      Roboto,
      sans-serif;
  }

  /* For screen readers only. */
  :global(.visually-hidden) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  :global(.hint) {
    margin: var(--space-s) 0 0;
    font-size: var(--small-text);
    color: var(--muted);
  }

  /*
   * Beats in rows of all, of half an even number (.halves), or of one: when they do not all fit,
   * the large factor makes a column at least --short-row wide. Takes --beat-count, --beat-least
   * and --beat-gap.
   */
  :global(.even-rows) {
    --all-least: calc(var(--beat-count) * (var(--beat-least) + var(--beat-gap)) - var(--beat-gap));
    --short-row: 100%;

    display: grid;
    gap: var(--beat-gap);
    grid-template-columns: repeat(
      auto-fit,
      minmax(
        min(100%, max(var(--beat-least), min(var(--short-row), (var(--all-least) - 100%) * 9999))),
        1fr
      )
    );
  }

  :global(.even-rows.halves) {
    --short-row: calc((100% - var(--beat-gap)) / 2);
  }

  /* A slider's name and, at the other end, what it is set to. */
  :global(.reading) {
    display: flex;
    justify-content: space-between;
    font-size: var(--small-text);
    color: var(--muted);
  }

  :global(input[type='range']) {
    box-sizing: border-box;
    min-height: var(--touch-target);
    margin: 0;
    accent-color: var(--accent);
  }

  :global(.field) {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    font-size: var(--small-text);
    color: var(--muted);
  }

  :global(button.choice) {
    min-width: var(--touch-target);
    min-height: var(--touch-target);
    padding: var(--space-s) var(--space-m);
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    font: inherit;
    font-size: var(--body-text);
  }

  /* One that only explains or adds, beside a heading: no box of its own to compete with it. */
  :global(button.choice.plain) {
    border-color: transparent;
    background: none;
    color: var(--muted);
  }

  :global(button.choice[aria-pressed='true']) {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  /* A button that opens something, while that is open. */
  :global(button.choice.opens[aria-expanded='true']) {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  :global(button.choice:disabled) {
    opacity: var(--disabled-opacity);
  }

  /* A disabled fieldset dims all it holds: its buttons must not be dimmed again. */
  :global(fieldset:disabled button.choice:disabled) {
    opacity: 1;
  }

  :global(h2) {
    margin: 0 0 var(--space-s);
    font-size: var(--heading-size);
  }
</style>
