<!--
  One of the buttons at a lane's right end: a small box in a target of full size. Each has its
  place, counted from the edge, on every lane. It lies over the lane's button, not in it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    /** 0 at the edge, 1 beside that. */
    place: 0 | 1;
    onpress: (opener: HTMLElement) => void;
    children: Snippet;
  }

  const { place, onpress, children, ...rest }: Props = $props();
</script>

<button
  type="button"
  style:--place={place}
  onclick={(event) => {
    onpress(event.currentTarget);
  }}
  {...rest}
>
  <span class="box">{@render children()}</span>
</button>

<style>
  /* In view while a long row scrolls, over its fades, as the dot at the start is. */
  button {
    position: sticky;
    right: calc(var(--place) * var(--tool-width));
    z-index: 2;
    align-self: start;
    justify-self: end;
    /* It lies in the row's scroll padding: without this, WebKit scrolls the row to focus it. */
    scroll-margin-inline-end: calc(-1 * var(--row-fade));
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: var(--tool-width);
    height: var(--touch-target);
    margin-right: calc(var(--place) * var(--tool-width));
    /* A short wide window has lower lane heads, which the box must not reach past. */
    padding: var(--tool-box-top, var(--space-xs)) 0 0;
    border: 0;
    background: none;
    color: var(--part);
    font: inherit;
  }

  .box {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: var(--tool-box-height, 1.75rem);
    border: 1px solid var(--key-edge);
    border-radius: 0.4rem;
    background: color-mix(in srgb, var(--border) 60%, var(--lane));
  }

  button:active .box {
    background: var(--accent-bg);
  }

  button[aria-expanded='true'] .box {
    border-color: var(--selected);
    background: var(--accent-bg);
    box-shadow: 0 0 0 1px var(--selected);
  }

  button:focus-visible {
    outline: none;
  }

  /* Round the box: the target's edges are the lane's and the other button's. */
  button:focus-visible .box {
    outline: calc(2 * var(--marker-width)) double var(--text);
  }
</style>
