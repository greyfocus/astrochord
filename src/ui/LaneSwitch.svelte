<!--
  The dot at the start of a lane, which switches its part off and on: filled while on, an outline
  while off, so that colour is not the only difference. It lies over the lane's button, not in it.
-->
<script lang="ts">
  import type { Part } from '$core/arrangement';

  import { LANE_SWITCH_LABELS } from './part-copy.js';

  interface Props {
    part: Part;
    on: boolean;
    ontoggle: () => void;
  }

  const { part, on, ontoggle }: Props = $props();
</script>

<button
  type="button"
  role="switch"
  aria-checked={on}
  aria-label={LANE_SWITCH_LABELS[part]}
  data-part={part}
  onclick={ontoggle}
>
  <span class="mark" aria-hidden="true"></span>
</button>

<style>
  /* In view while a long row scrolls, over its fades and over the padding of the lane's head. */
  button {
    position: sticky;
    left: 0;
    z-index: 2;
    /* It lies in the row's scroll padding: without this, WebKit scrolls the row to focus it. */
    scroll-margin-inline-start: calc(-1 * var(--row-fade));
    display: flex;
    justify-content: center;
    align-items: flex-start;
    width: var(--touch-target);
    height: var(--touch-target);
    padding: 0;
    border: 0;
    background: none;
    /* The text of the lane's head, whose first line the mark is level with. */
    font: inherit;
    font-size: var(--small-text);
  }

  /* Inside the target, whose edge the name starts at. */
  button:focus-visible {
    outline-offset: calc(-1 * var(--marker-width));
  }

  .mark {
    box-sizing: border-box;
    width: var(--dot-size);
    height: var(--dot-size);
    margin-top: calc(var(--head-padding) + (1lh - var(--dot-size)) / 2);
    border: var(--marker-width) solid var(--muted);
    border-radius: 50%;
  }

  [aria-checked='true'] .mark {
    border-color: var(--part);
    background: var(--part);
  }
</style>
