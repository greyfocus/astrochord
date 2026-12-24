<!-- Over the roll's notes, a fade at each edge that has notes beyond it. -->
<script lang="ts">
  interface Props {
    edges: { readonly above: boolean; readonly below: boolean };
    /** Where the notes show, in the roll's box: under the ruler and right of the keyboard. */
    top: number;
    left: number;
    width: number;
    /** The height of the whole view, at whose foot the lower fade lies. */
    height: number;
  }

  const { edges, top, left, width, height }: Props = $props();
</script>

{#if edges.above}
  <div
    class="fade"
    data-fade="above"
    aria-hidden="true"
    style:top="{top}px"
    style:left="{left}px"
    style:width="{width}px"
  ></div>
{/if}
{#if edges.below}
  <div
    class="fade"
    data-fade="below"
    aria-hidden="true"
    style:top="calc({height}px - var(--row-fade))"
    style:left="{left}px"
    style:width="{width}px"
  ></div>
{/if}

<style>
  /* Not layered: the ruler and the keyboard, which are, stay over it. */
  .fade {
    position: absolute;
    height: var(--row-fade);
    pointer-events: none;
  }

  [data-fade='above'] {
    background: linear-gradient(to bottom, var(--backdrop), transparent);
  }

  [data-fade='below'] {
    background: linear-gradient(to top, var(--backdrop), transparent);
  }
</style>
