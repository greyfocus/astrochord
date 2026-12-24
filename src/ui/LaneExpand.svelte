<!--
  The ⤢ at the end of a lane, which shows its part's notes large. It lies over the lane's button,
  not in it.
-->
<script lang="ts">
  import type { Part } from '$core/arrangement';

  import { rollKey } from './reveal.svelte.js';
  import { expandLabel } from './roll-copy.js';

  interface Props {
    part: Part;
    onexpand: (opener: HTMLElement) => void;
  }

  const { part, onexpand }: Props = $props();
</script>

<button
  type="button"
  data-focus-key={rollKey(part)}
  aria-label={expandLabel(part)}
  aria-haspopup="dialog"
  onclick={(event) => {
    onexpand(event.currentTarget);
  }}
>
  <span aria-hidden="true">⤢</span>
</button>

<style>
  /* In view while a long row scrolls, over its fades, as the dot at the start is. */
  button {
    position: sticky;
    right: 0;
    z-index: 2;
    align-self: start;
    justify-self: end;
    /* It lies in the row's scroll padding: without this, WebKit scrolls the row to focus it. */
    scroll-margin-inline-end: calc(-1 * var(--row-fade));
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: var(--touch-target);
    height: var(--touch-target);
    padding: var(--head-padding) 0 0;
    border: 0;
    background: none;
    color: var(--accent);
    /* The text of the lane's head, whose first line the sign is level with. */
    font: inherit;
    font-size: var(--small-text);
  }

  /* Inside the target, whose edge is the lane's. */
  button:focus-visible {
    outline-offset: calc(-1 * var(--marker-width));
  }
</style>
