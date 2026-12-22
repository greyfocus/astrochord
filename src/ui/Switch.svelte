<!-- An on/off switch: its label, then a track whose thumb sits right while it is on. -->
<script lang="ts">
  interface Props {
    label: string;
    on: boolean;
    ontoggle: () => void;
  }

  const { label, on, ontoggle }: Props = $props();
</script>

<button type="button" class="choice switch" role="switch" aria-checked={on} onclick={ontoggle}>
  {label}
  <span class="track" aria-hidden="true"><span class="thumb"></span></span>
</button>

<style>
  .switch {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: var(--space-m);
  }

  .track {
    --thumb: 1rem;
    display: flex;
    flex-shrink: 0;
    width: calc(2 * var(--thumb));
    padding: var(--space-xs);
    border: var(--control-border);
    border-radius: var(--thumb);
    background: var(--ink);
  }

  .thumb {
    width: var(--thumb);
    height: var(--thumb);
    border-radius: 50%;
    background: var(--muted);
  }

  [aria-checked='true'] .track {
    border-color: var(--selected);
    background: var(--selected);
  }

  [aria-checked='true'] .thumb {
    margin-left: auto;
    background: var(--ink);
  }
</style>
