<!--
  A part's notes over the whole window: a modal dialog with the parts, to switch without closing,
  and the play bar. What is open on the page behind stays as it is.
-->
<script lang="ts">
  import { PARTS } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import { partSequence } from '$core/readout';
  import type { StepCount } from '$core/time';

  import { afterFrame } from './after-frame.js';
  import type { Conductor } from './conductor.svelte.js';
  import { LANE_NAMES, PARTS_LABEL, partRowLabel } from './part-copy.js';
  import PlayBar from './PlayBar.svelte';
  import type { Reveal } from './reveal.svelte.js';
  import { barTexts, CLOSE_ROLL_LABEL, rollAreaLabel, rollTitle } from './roll-copy.js';
  import RollScroller from './RollScroller.svelte';
  import { shownBar } from './shown-bar.js';
  import { positionLabel } from './stage-copy.js';
  import type { Studio } from './studio.svelte.js';
  import { NOTES_HINT } from './views-copy.js';

  interface Props {
    part: Part;
    studio: Studio;
    /** How many cells a bar of the part is shown in. */
    cells: StepCount;
    conductor: Conductor;
    reveal: Reveal;
    status: string;
    /** Keeps what the sound is doing for screen readers only, when it asks for nothing. */
    quiet: boolean;
    ontoggle: () => void;
  }

  const { part, studio, cells, conductor, reveal, status, quiet, ontoggle }: Props = $props();
  const titleId = $props.id();

  let dialog = $state<HTMLDialogElement>();
  let title = $state<HTMLElement>();

  const meter = $derived(studio.settings.meter);
  /** The same object until the notes change, which the scroller takes to mean new notes. */
  const sequence = $derived(partSequence(studio.sequence, part));

  /*
   * The dialog opens first, then the drawing is made, then the list of the notes, each in its own
   * task, and another part's list comes after its drawing too: all at once, a long fast loop holds
   * up the player for longer than it hands over ahead.
   */
  let opened = $state(false);
  /** The part whose notes are listed. */
  let listed = $state<Part | null>(null);

  $effect(() => {
    if (!opened) {
      return afterFrame(() => {
        opened = true;
      });
    }

    const next = part;

    if (listed === next) return;

    // Forgotten at once, so that a quick switch there and back lists it afresh too.
    listed = null;

    return afterFrame(() => {
      listed = next;
    });
  });

  // The heading takes focus, so that Space plays at once.
  $effect(() => {
    dialog?.showModal();
    title?.focus({ preventScroll: true });
  });

  function cancel(event: Event): void {
    // It closes by being taken off the page.
    event.preventDefault();
    reveal.closeRoll();
  }
</script>

<!-- `close` too: some browsers send it without `cancel`. -->
<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  oncancel={cancel}
  onclose={() => {
    reveal.closeRoll();
  }}
>
  <header>
    <h2 id={titleId} class="visually-hidden" tabindex="-1" bind:this={title}>{rollTitle(part)}</h2>
    <div class="parts" role="group" aria-label={PARTS_LABEL}>
      {#each PARTS as each (each)}
        <button
          type="button"
          class="choice"
          aria-pressed={each === part}
          disabled={!studio.sounding[each]}
          onclick={() => {
            reveal.switchRoll(each);
          }}
        >
          <span class="dot" data-part={each} aria-hidden="true"></span>
          {studio.partsOn[each] ? LANE_NAMES[each] : partRowLabel(each, false)}
        </button>
      {/each}
    </div>
    <button
      type="button"
      class="choice close"
      aria-label={CLOSE_ROLL_LABEL}
      onclick={() => {
        reveal.closeRoll();
      }}
    >
      ✕
    </button>
  </header>
  <div class="notes">
    {#if opened}
      <RollScroller
        {part}
        {sequence}
        chords={studio.chords}
        {meter}
        {cells}
        position={conductor.position}
        label={rollAreaLabel(part)}
        current={conductor.currentBar}
        opensAt={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
      />
    {/if}
  </div>
  <p class="hint">{NOTES_HINT}</p>
  <ul class="visually-hidden">
    {#if listed === part}
      {#each barTexts(sequence, studio.chords, meter, cells) as text (text)}
        <li>{text}</li>
      {/each}
    {/if}
  </ul>
  <div class="foot">
    <PlayBar
      playing={conductor.playing}
      disabled={studio.progression.length === 0}
      position={positionLabel(conductor.currentBar, studio.chords)}
      {status}
      {quiet}
      hintBeside
      {ontoggle}
    />
  </div>
</dialog>

<style>
  /* The page behind is held still while this covers it. */
  :global(html:has(dialog[open])) {
    overflow: hidden;
  }

  /* The whole window, its content clear of a notch and the home indicator. */
  dialog {
    box-sizing: border-box;
    position: fixed;
    inset: 0;
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
      env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
    overflow: hidden;
    border: 0;
    background: var(--ink);
    color: var(--text);
  }

  dialog[open] {
    display: grid;
    grid-template:
      'parts close' auto
      'notes notes' minmax(0, 1fr)
      'hint hint' auto
      'foot foot' auto / minmax(0, 1fr) auto;
    align-items: center;
  }

  /* Its children take their own places in the dialog's grid. */
  header {
    display: contents;
  }

  .parts {
    grid-area: parts;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    padding: var(--space-xs) var(--space-s);
  }

  /* Drums, the fourth, would take a second line on a phone: see below. */
  .parts button {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    padding-inline: var(--space-s);
    font-size: var(--small-text);
  }

  /* Tighter on a phone, so that all four stand on one line beside ✕ from 360 px; narrower, they wrap. */
  @media (max-width: 26rem) {
    .parts {
      gap: var(--space-xs);
      padding-inline: var(--space-s) var(--space-xs);
    }

    .parts button {
      padding-inline: var(--space-xs);
    }
  }

  .dot {
    width: var(--dot-size);
    height: var(--dot-size);
    border-radius: 50%;
    background: var(--part);
  }

  /* In the top right corner, however many lines the parts take. */
  .close {
    grid-area: close;
    align-self: start;
    margin: var(--space-xs) var(--space-s) var(--space-xs) 0;
  }

  .notes {
    grid-area: notes;
    align-self: stretch;
    min-width: 0;
    min-height: 0;
  }

  .hint {
    grid-area: hint;
    margin: 0;
    padding: var(--space-xs) var(--space-s) 0;
  }

  .foot {
    grid-area: foot;
    min-width: 0;
    padding: var(--space-xs) var(--space-s);
  }

  /*
   * A short window leaves the height to the notes, where one line has the width for it all. The
   * width is in rem, which a media query takes from the browser's text size: larger text needs more.
   */
  @media (max-height: 600px) and (min-width: 45rem) {
    dialog[open] {
      grid-template:
        'parts foot close' auto
        'notes notes notes' minmax(0, 1fr)
        'hint hint hint' auto / auto minmax(0, 1fr) auto;
    }

    /* The last line here, with the window's edge under it. */
    .hint {
      padding-bottom: var(--space-xs);
    }
  }
</style>
