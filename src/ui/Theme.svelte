<!-- The page's custom properties and base styles; the components read them. -->

<style>
  :global(html) {
    --border: #3a4160;
    --surface: #1c2030;
    --text: #e8eaf0;
    --muted: #aab0c0;
    --accent: #8ab4ff;
    --accent-bg: #2a3a66;
    --tonic: #5ec98f;
    --subdominant: #e8c25a;
    --dominant: #f07a7a;
    --error: #f07a7a;
    --control-border: 1px solid var(--border);
    --body-text: 1rem;
    --touch-target: 44px;
    --radius: 0.5rem;
    --small-text: 0.9rem;
    --space-xs: 0.25rem;
    --space-s: 0.5rem;
    --space-m: 0.75rem;
    --function-border: 4px;
    --heading-size: 1.1rem;
    --disabled-opacity: 0.5;
    --chord-part: var(--accent);
    --arp-part: #f0a8e0;
    --step-size: 2.75rem;
    --min-key-width: 14px;
    --key-height: 7rem;
    --roll-row-height: 6px;
    --ink: #11131a;
    --white-key: #f2f3f7;
    --cell-text-size: 0.7rem;
    --key-label-size: 0.5rem;
    --marker-width: 2px;
    --swatch-size: 1rem;
    --pair-stay: #8a5cf0;
    --pair-leave: #d4356f;
    --pair-arrive: #3f7fe0;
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

  :global(.hint) {
    margin: var(--space-s) 0 0;
    font-size: var(--small-text);
    color: var(--muted);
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

  :global(button.choice[aria-pressed='true']) {
    border-color: var(--accent);
    background: var(--accent-bg);
  }

  :global(h2) {
    margin: 0 0 var(--space-s);
    font-size: var(--heading-size);
  }
</style>
