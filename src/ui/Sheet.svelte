<!--
  The bottom sheet of the compact layout: half or full height, closed by its button or a drag
  down. It is not modal, so the page above it stays in use.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Snippet } from 'svelte';

  import { CLOSE_SHEET_LABEL, EXPAND_LABEL, SHRINK_LABEL } from './card-copy.js';

  interface Props {
    label: string;
    onclose: () => void;
    children: Snippet;
  }

  const { label, onclose, children }: Props = $props();

  /** A drag released further than this from where it started moves the sheet one height. */
  const SHEET_SNAP = 48;
  /** A press that moves no further than this is a tap. */
  const TAP_SLOP = 12;

  let sheet = $state<HTMLElement>();
  let full = $state(false);
  let startY: number | null = $state(null);
  let dragged = false;
  /** Whether the user is moving the sheet to another height: only then does its top slide. */
  let sliding = $state(false);
  /** How far down the held handle has moved the sheet's top. */
  let drag = $state(0);

  /** Lets the sheet's top slide to where it is going, if it is not there already. */
  function slide(): void {
    sliding = true;
    void tick().then(() => {
      if (sheet?.getAnimations().some((each) => each instanceof CSSTransition) !== true) {
        sliding = false;
      }
    });
  }

  function press(event: PointerEvent): void {
    startY = event.clientY;
    dragged = false;
  }

  function move(event: PointerEvent): void {
    if (startY !== null) drag = event.clientY - startY;
  }

  function release(event: PointerEvent): void {
    if (startY === null) return;

    const down = event.clientY - startY;

    slide();
    cancel();
    dragged = Math.abs(down) > TAP_SLOP;

    if (down < -SHEET_SNAP) full = true;
    else if (down > SHEET_SNAP) lower();
  }

  function lower(): void {
    if (full) full = false;
    else onclose();
  }

  /** Lets go of the handle: the sheet rests at its height again. */
  function cancel(): void {
    startY = null;
    drag = 0;
  }

  /** A click that ends a drag is not a tap; one from the keyboard (detail 0) always is. */
  function toggle(event: MouseEvent): void {
    if (event.detail > 0 && dragged) return;

    slide();
    full = !full;
  }
</script>

<svelte:window onpointermove={move} onpointerup={release} onpointercancel={cancel} />

<section
  bind:this={sheet}
  class="sheet"
  class:full
  class:sliding={sliding && startY === null}
  style:--drag="{drag}px"
  aria-label={label}
  ontransitionend={() => {
    sliding = false;
  }}
>
  <div class="bar">
    <button
      type="button"
      class="handle"
      aria-label={full ? SHRINK_LABEL : EXPAND_LABEL}
      onpointerdown={press}
      onclick={toggle}
    >
      <span class="grip"></span>
    </button>
    <button type="button" class="choice" aria-label={CLOSE_SHEET_LABEL} onclick={onclose}>✕</button>
  </div>
  <div class="body">{@render children()}</div>
</section>

<style>
  .sheet {
    position: fixed;
    /* Its top is what moves; the bottom rests on the play bar, which stays in view. */
    top: max(
      env(safe-area-inset-top, 0px),
      calc(var(--half-top, calc(100dvh - var(--sheet-half))) + var(--drag, 0px))
    );
    right: 0;
    bottom: var(--play-bar, 0px);
    left: 0;
    z-index: 2;
    overflow: hidden;
    padding: 0 env(safe-area-inset-right, 0px) 0 env(safe-area-inset-left, 0px);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    border-top: var(--control-border);
    border-radius: var(--radius) var(--radius) 0 0;
    background: var(--ink);
    box-shadow: 0 0 var(--space-m) var(--shade);
  }

  .full {
    top: max(env(safe-area-inset-top, 0px), calc(env(safe-area-inset-top, 0px) + var(--drag, 0px)));
  }

  .bar {
    display: flex;
    gap: var(--space-s);
    padding: var(--space-xs) var(--space-s);
  }

  :global(main.short) .bar {
    padding-block: 0;
  }

  .handle {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: var(--touch-target);
    /* The button beside it is as wide as a touch target: this centres the grip on the sheet. */
    padding: 0 0 0 calc(var(--touch-target) + var(--space-s));
    border: 0;
    background: none;
    cursor: grab;
    touch-action: none;
  }

  .grip {
    width: 3rem;
    height: var(--space-xs);
    border-radius: var(--radius);
    background: var(--muted);
  }

  .body {
    /* Holds what is positioned inside it, which would otherwise make the sheet itself scroll. */
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    /* In line with the page behind it; the sheet itself keeps clear of the safe area. */
    padding: var(--space-xs)
      calc(var(--page-right, var(--space-m)) - env(safe-area-inset-right, 0px)) var(--space-m)
      calc(var(--page-left, var(--space-m)) - env(safe-area-inset-left, 0px));
  }

  .body > :global(*) {
    flex-shrink: 0;
  }

  @media (prefers-reduced-motion: no-preference) {
    .sheet {
      animation: rise 0.2s ease-out;
    }

    .sliding {
      transition: top 0.2s ease-out;
    }
  }

  @keyframes rise {
    from {
      transform: translateY(100%);
    }
  }
</style>
