<!--
  A part's sound or notes on compact screens (ADR 0036): it fills what is left between the part's
  lane, at the top of the screen, and the play bar. It is closed by its button, the lane, the play
  bar's button or a pull at its header.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';

  import { CLOSE_PANEL_LABEL } from './card-copy.js';
  import { panelTop } from './panel-move.js';
  import type { PanelMove } from './panel-move.js';

  interface Props {
    label: string;
    /** The part's lane, which the panel lies under. */
    lane: () => HTMLElement | null;
    move: PanelMove;
    /** Whether the page has turned wide, where the panel leaves at once. */
    wide: boolean;
    onclose: () => void;
    /** What stands beside the close button. */
    action?: Snippet;
    children: Snippet;
  }

  const { label, lane, move, wide, onclose, action, children }: Props = $props();
  const id = $props.id();

  /** Pulled down further than this, the header closes the panel. */
  const PULL_TO_CLOSE = 48;

  let top = $state(0);
  let phase = $state<'opening' | 'open' | 'closing'>('opening');
  let held: { readonly pointer: number; readonly y: number } | null = null;
  let pull = $state(0);

  /** Svelte asks again for each way, and says which. */
  const rise: (node: Element) => (options?: { direction: 'in' | 'out' }) => TransitionConfig =
    () => (options) => {
      if (wide) return { duration: 0 };

      if (options?.direction === 'out') {
        phase = 'closing';

        return move.closing();
      }

      phase = 'opening';
      pull = 0;

      return move.opening();
    };

  function measure(): void {
    const under = lane();

    if (under) top = panelTop(under);
  }

  /** After a resize the lane may stand elsewhere in the page. */
  function resized(): void {
    measure();

    if (phase === 'open') move.align();
  }

  function press(event: PointerEvent): void {
    if (held !== null || event.button !== 0) return;

    if (event.target instanceof Element && event.target.closest('button') === null)
      held = { pointer: event.pointerId, y: event.clientY };
  }

  function drag(event: PointerEvent): void {
    if (held?.pointer === event.pointerId) pull = Math.max(event.clientY - held.y, 0);
  }

  function release(event: PointerEvent): void {
    if (held?.pointer !== event.pointerId) return;

    held = null;

    if (pull > PULL_TO_CLOSE) onclose();
    else pull = 0;
  }

  function cancel(event: PointerEvent): void {
    if (held?.pointer !== event.pointerId) return;

    held = null;
    pull = 0;
  }

  // Its lane grows when it says that another sound is playing instead.
  $effect(() => {
    const under = lane();

    if (!under) return;

    const observer = new ResizeObserver(measure);

    observer.observe(under);
    measure();

    return () => {
      observer.disconnect();
    };
  });
</script>

<svelte:window
  onresize={resized}
  onpointermove={drag}
  onpointerup={release}
  onpointercancel={cancel}
/>

<!-- Room to scroll the last lane to the top. -->
<div class="room"></div>
<div class="strip"></div>
<section
  class="part-panel"
  class:opening={phase === 'opening'}
  aria-labelledby={id}
  style:top="{top}px"
  style:--pull="{pull}px"
  transition:rise
  onintroend={() => {
    phase = 'open';
    move.align();
  }}
  onoutroend={() => {
    // Turned wide, it is still open: turned back, it closes to where the page was.
    if (!wide) move.forget();
  }}
>
  <!-- A pull is a shortcut: the button beside it closes the panel too. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="bar" onpointerdown={press}>
    <h2 {id} tabindex="-1">{label}</h2>
    {@render action?.()}
    <button type="button" class="choice" aria-label={CLOSE_PANEL_LABEL} onclick={onclose}>✕</button>
  </div>
  <div class="body">{@render children()}</div>
</section>

<style>
  /* The page behind is held. */
  :global(html:has(.part-panel)) {
    overflow: hidden;
  }

  /* A drag that begins on what stays in use must not pan the page, which iOS does all the same. */
  :global(main:has(.part-panel) :is(.lane, .lane button, .bottom, .bottom button)) {
    touch-action: pan-x;
  }

  /* What slides under the finger during the move takes no tap. */
  :global(main:has(.part-panel:is(.opening, [inert]))) {
    pointer-events: none;
  }

  .room {
    flex-shrink: 0;
    height: 100dvh;
  }

  /* Nothing of the page shows over the lane, beside a notch. */
  .strip {
    position: fixed;
    top: 0;
    right: 0;
    left: 0;
    z-index: 2;
    height: env(safe-area-inset-top, 0px);
    background: var(--ink);
  }

  .part-panel {
    position: fixed;
    right: 0;
    bottom: var(--play-bar, 0px);
    left: 0;
    z-index: 2;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    border-top: var(--control-border);
    border-radius: var(--radius) var(--radius) 0 0;
    background: var(--ink);
    box-shadow: 0 0 var(--space-m) var(--shade);
    transform: translateY(var(--pull));
  }

  .bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-s);
    padding: var(--space-m) var(--page-right) 0 var(--page-left);
    touch-action: none;
    cursor: grab;
    user-select: none;
  }

  /* The sign that it can be pulled. */
  .bar::before {
    content: '';
    position: absolute;
    top: var(--space-xs);
    left: calc(50% - 1.25rem);
    width: 2.5rem;
    height: var(--space-xs);
    border-radius: var(--radius);
    background: var(--muted);
  }

  h2 {
    margin: 0 auto 0 0;
  }

  h2:focus {
    outline: none;
  }

  .body {
    /* Its height is known to what opens inside it. */
    container-type: size;
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: none;
    display: flex;
    flex-direction: column;
    padding: var(--space-xs) var(--page-right) var(--space-s) var(--page-left);
  }

  .body > :global(*) {
    flex-shrink: 0;
  }

  @media (max-height: 37.5rem) {
    .bar {
      padding-top: var(--space-s);
    }
  }

  /* A phone on its side: the header stands at the right, so that the height is the content's. */
  @media (max-height: 30rem) and (min-width: 37.5rem) {
    .part-panel {
      flex-direction: row-reverse;
    }

    .bar {
      flex-direction: column-reverse;
      justify-content: flex-end;
      align-items: stretch;
      padding: var(--space-s) var(--page-right) 0 0;
    }

    .bar::before {
      display: none;
    }

    .bar :global(button) {
      padding-inline: var(--space-xs);
    }

    h2 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    .body {
      padding: var(--space-s) var(--space-m) var(--space-s) var(--page-left);
    }
  }
</style>
